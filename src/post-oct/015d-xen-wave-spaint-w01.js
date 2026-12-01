
/* SPECTRAL-PAINT-01 · Mal-Sitzung im Wave Editor (Stufe 0 + 1 der Claude-Variante, docs/PLAN_SPECTRAL-PAINT_CLAUDE.md).
   Werkzeuge: Auswahl (V), Pinsel (B; Alt = abschwächen), Radierer (E; Abschwächen / Restore), Morph Push (M, Frequenzrichtung).
   - Leiste nur in der Spektralansicht; Pinselring, Bearbeitungs-Tönung und Sitzungsrahmen auf einer eigenen Overlay-Ebene über der
     Loop-Mask-Wellenform (kein Neuzeichnen des Hosts pro Mausbewegung). Lila Masken-Anfasser bleiben greifbar.
   - Sitzung = lila Maske (sonst die Ansicht), höchstens 20 s. Bearbeitungsfelder je Kanal (Frames × 256 log-Zeilen) im Main Thread;
     Analyse und Resynthese (Phase-Warp) im Web Worker; nach jedem Strich zeigt die Ansicht das BERECHNETE Ergebnis.
   - Eine Undo-Kette: offene Striche zuerst, dann das Dokument. Offene Sitzung sperrt andere Audio-Änderungen (wie unangewendete Effekte).
   - Play / Loop / B · Project hören die Vorschau; A · Original das Original; Apply = ein Undo-Schritt im Wave-Dokument. */
(function(root){'use strict';
if(root.__XenSpectralPaint)return;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const $=(tag,attrs={},text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v!=null)e.setAttribute(k,v)}if(text!=null)e.textContent=text;return e};
const P=()=>root.__XenSpectralPaintCore;
const MAX_SEC=20,MIN_SEC=.25;
const ICONS={
 select:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="17" height="17" fill="none"><path d="M5 3l10 6.2-4.4 1.1 2.6 5-1.9 1-2.6-5L5 14.6Z" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
 brush:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="17" height="17" fill="none"><path d="M16.5 3.5 9 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.4 10.7c-2.2-.2-3.8 1.4-3.6 3.6-.1 1.2-.9 2-2.3 2.3 2.8 1.4 6.6.6 7.6-2.3Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
 eraser:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="17" height="17" fill="none"><path d="M3.5 12.6 10.8 5.3a1.6 1.6 0 0 1 2.3 0l2.6 2.6a1.6 1.6 0 0 1 0 2.3l-6 6H6.4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.2 8.9l4.9 4.9" stroke="currentColor" stroke-width="1.4"/><path d="M9.7 16.2H17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
 morph:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="17" height="17" fill="none"><path d="M2.5 14c3-.2 4.5-1.4 5.3-4.2.8-2.8 2.4-4.3 5.5-4.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".55"/><path d="M2.5 17.2c3.4-.2 5.2-1.8 6.1-4.9.9-3 2.8-4.6 6.4-4.9" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".55"/><path d="M15.5 2.5v6M13 5l2.5-2.5L18 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const TOOLS=[['select','Select / Mask · V — the purple mask and Golden Move work as usual'],['brush','Brush · B — boosts the spectrum where you paint (hold Alt to attenuate)'],
 ['eraser','Eraser · E — Attenuate removes sound where you paint; Restore paints back to the original'],['morph','Morph Push · M — drag up or down to shift partials in frequency (Phase-Warp keeps them coherent)']];

class SpectralPaint{
 constructor(editor){
  this.ed=editor;this.tool='select';this.eraserMode='attenuate';this.size=26;this.intensity=.6;this.hardness=.5;
  this.session=null;this.undoStack=[];this.redoStack=[];this.stroke=null;this.hover=null;this.frame=0;
  this.worker=null;this.workerFailed=false;this.job=0;this.renderTimer=0;this.pending=null;
  this.onHover=e=>{if(!this.painting())return;this.hover={x:e.clientX,y:e.clientY};this.requestDraw()};
  this.onLeave=()=>{if(this.hover){this.hover=null;this.requestDraw()}};
  const c=editor.options.detailCanvas;c?.addEventListener('pointermove',this.onHover);c?.addEventListener('pointerleave',this.onLeave);
 }
 /* ---------- state ---------- */
 spectral(){return root.__XenWaveUIW01?.viewMode?.()==='spectral'}
 painting(){return this.tool!=='select'&&this.spectral()&&!!this.ed.overlay&&this.ed.activeWorkspace!=='scratch'}
 get dirty(){return !!this.session&&this.undoStack.length>0}
 canUndo(){return this.undoStack.length>0}
 hasPreview(){return !!this.session?.preview&&this.dirty}
 setTool(tool){
  if(!TOOLS.some(t=>t[0]===tool))return;
  this.tool=tool;
  if(tool!=='select'&&!this.spectral())this.ed.setViewMode('spectral');
  this.ed.setStatus(tool==='select'?'Select / Mask: the purple mask and Golden Move work as usual; spectral edits stay until Apply or Clear.':TOOLS.find(t=>t[0]===tool)[1]+'. Paint inside the purple mask (up to '+MAX_SEC+' s).');
  this.sync();this.requestDraw();
 }
 /* ---------- bar ---------- */
 buildBar(){
  const bar=$('div',{class:'xwe-paint-bar',role:'toolbar','aria-label':'Spectral paint','data-xwe-paint-bar':'true'});
  const tools=$('div',{class:'xwe-paint-tools',role:'group','aria-label':'Spectral tools'});
  for(const [id,title] of TOOLS){const b=$('button',{type:'button',class:'xwe-paint-tool','data-xwe-paint-tool':id,'aria-label':title.split(' — ')[0],title,'aria-pressed':'false',onclick:()=>this.setTool(this.tool===id&&id!=='select'?'select':id)});b.innerHTML=ICONS[id];tools.append(b)}
  const ctx=$('div',{class:'xwe-paint-context'});
  this.eraserModes=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Eraser mode'});
  for(const [id,label,title] of [['attenuate','Attenuate','Removes sound where you paint'],['restore','Restore','Paints the edit back to the original audio']])this.eraserModes.append($('button',{type:'button','data-xwe-eraser-mode':id,title,'aria-pressed':'false',onclick:()=>{this.eraserMode=id;this.sync()}},label));
  this.morphMode=$('span',{class:'xwe-paint-note',title:'Stage 1: Push in frequency direction'},'Push ↕');
  ctx.append(this.eraserModes,this.morphMode);
  const slider=(label,key,min,max,step,fmt,title)=>{const wrap=$('label',{class:'xwe-paint-slider',title}),input=$('input',{type:'range',min,max,step,'data-xwe-paint-param':key}),out=$('span',{class:'xwe-paint-value'});
   const toUi=v=>key==='size'?v:Math.round(v*100);input.value=String(toUi(this[key]));out.textContent=fmt(this[key]);
   input.addEventListener('input',()=>{const v=Number(input.value);this[key]=key==='size'?v:v/100;out.textContent=fmt(this[key]);this.requestDraw()});
   wrap.append($('span',{class:'xwe-paint-label'},label),input,out);return wrap};
  const params=$('div',{class:'xwe-paint-params'});
  params.append(slider('Size','size',4,120,1,v=>v+' px','Brush radius on screen · [ and ]'),slider('Int','intensity',5,100,1,v=>Math.round(v*100)+' %','Intensity: boost up to +24 dB, cut / restore strength, morph follow'),slider('Hard','hardness',0,100,1,v=>Math.round(v*100)+' %','Hardness of the brush edge'));
  const engine=$('span',{class:'xwe-paint-engine',title:'Resynthesis engine (stage 1): Phase-Warp — untouched cells stay exact, shifted partials keep coherent phase, L+R keeps the stereo phase'},'Phase-Warp');
  this.info=$('span',{class:'xwe-paint-info','aria-live':'polite'});
  const act=$('div',{class:'xwe-paint-actions'});
  this.undoBtn=$('button',{type:'button',title:'Undo stroke · Ctrl+Z','aria-label':'Undo stroke',onclick:()=>this.undo()},'↶');
  this.redoBtn=$('button',{type:'button',title:'Redo stroke · Ctrl+Shift+Z','aria-label':'Redo stroke',onclick:()=>this.redo()},'↷');
  this.clearBtn=$('button',{type:'button',title:'Discard all spectral edits of this session',onclick:()=>this.clear()},'Clear');
  this.applyBtn=$('button',{type:'button',class:'xwe-paint-apply',title:'Write the spectral edits into the audio (one undo step)','data-xwe-paint-apply':'true',onclick:()=>this.apply()},'Apply Spectral');
  act.append(this.undoBtn,this.redoBtn,this.clearBtn,this.applyBtn);
  bar.append(tools,ctx,params,engine,this.info,act);
  this.bar=bar;this.sync();return bar;
 }
 sync(){
  const bar=this.bar,spectral=this.spectral();
  if(bar){
   bar.hidden=!spectral;
   bar.querySelectorAll('[data-xwe-paint-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintTool===this.tool)));
   this.eraserModes.hidden=this.tool!=='eraser';this.morphMode.hidden=this.tool!=='morph';
   this.eraserModes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweEraserMode===this.eraserMode)));
   this.undoBtn.disabled=!this.undoStack.length;this.redoBtn.disabled=!this.redoStack.length;this.clearBtn.disabled=!this.session;this.applyBtn.disabled=!this.dirty;
   const s=this.session,sr=this.ed.doc?.sampleRate||48000;
   this.info.textContent=s?`${(s.a/sr).toFixed(2)}–${(s.b/sr).toFixed(2)} s${this.pending||this.renderTimer?' · rendering…':this.dirty?' · '+this.undoStack.length+' stroke'+(this.undoStack.length>1?'s':''):''}`:'mask ≤ '+MAX_SEC+' s';
   bar.dataset.rendering=String(!!(this.pending||this.renderTimer));
  }
  const canvas=this.ed.options.detailCanvas;
  if(canvas){if(this.painting())canvas.dataset.xwePaintTool=this.tool;else delete canvas.dataset.xwePaintTool}
  const ub=this.ed.undoApplyButton;if(ub)ub.disabled=!this.ed.canUndoDocument();
  if(this.ed.redoButton)this.ed.redoButton.disabled=!(this.redoStack.length||this.ed.doc?.history?.future?.length);
  this.requestDraw();
 }
 blocked(operation){this.ed.setStatus(`${operation} not applied · open spectral edits (${this.undoStack.length} stroke${this.undoStack.length>1?'s':''}). Use Apply Spectral, or Clear them first.`);this.sync()}
 /* ---------- keys (only while the Spectrum view shows the bar) ---------- */
 handleKey(e){
  if(!this.spectral()||!this.bar||this.bar.hidden||e.ctrlKey||e.metaKey||e.altKey)return false;
  if(e.key==='Escape'&&this.tool!=='select'){e.preventDefault();this.setTool('select');return true}
  const map={v:'select',b:'brush',e:'eraser',m:'morph'},k=String(e.key).toLowerCase();
  if(map[k]){e.preventDefault();this.setTool(map[k]);return true}
  if(e.key==='['||e.key===']'){e.preventDefault();this.size=clamp(Math.round(this.size*(e.key===']'?1.2:1/1.2)),4,120);const inp=this.bar.querySelector('[data-xwe-paint-param="size"]');if(inp){inp.value=String(this.size);inp.dispatchEvent(new Event('input'))}return true}
  return false;
 }
 /* ---------- session ---------- */
 ensureSession(){
  const doc=this.ed.doc,core=P();if(!doc||!core)return null;
  if(this.session&&this.session.doc!==doc)this.discard('The audio changed: the open spectral edits were discarded.');
  if(this.session)return this.session;
  const sr=doc.sampleRate,sel=doc.selection,view=doc.viewport;
  let a=sel.end>sel.start?sel.start:view.start,b=sel.end>sel.start?sel.end:view.end;
  if((b-a)/sr>MAX_SEC+1e-9){this.ed.setStatus(`Spectral paint works on up to ${MAX_SEC} s at a time: narrow the purple mask (it is ${((b-a)/sr).toFixed(1)} s).`);return null}
  if((b-a)/sr<MIN_SEC){this.ed.setStatus('Select at least '+MIN_SEC*1000+' ms with the purple mask to paint.');return null}
  const lay=core.layout(a,b),C=Math.min(2,doc.channels.length),n=lay.frames*core.ROWS;
  const fields={gain:[],dy:[]};for(let c=0;c<C;c++){const g=new Float32Array(n);g.fill(1);fields.gain.push(g);fields.dy.push(new Float32Array(n))}
  const e0=Math.max(0,a-core.N),e1=Math.min(doc.frames,b+core.N);
  this.session={id:++this.job,doc,sr,a,b,lay,C,fields,excerpt:{start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))},preview:null,work:null,asset:null,vis:[],version:0,renderedVersion:-1};
  this.undoStack=[];this.redoStack=[];
  this.initRunner(this.session);
  return this.session;
 }
 discard(message){
  this.session=null;this.undoStack=[];this.redoStack=[];this.pending=null;if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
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
    "else if(d.kind==='render'){const an=sessions.get(d.id);if(!an)throw new Error('spectral session not analysed');const out=P.render(an,d.fields,{ipdLock:d.ipdLock});"+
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
  const job=++this.job,fields={gain:s.fields.gain.map(f=>f.slice()),dy:s.fields.dy.map(f=>f.slice())},ipdLock=s.C===2,version=s.version;
  const p=new Promise(resolve=>{this.pending={job,resolve,session:s,version}});
  if(this.worker){this.worker.postMessage({kind:'render',id:s.id,job,fields,ipdLock},[...fields.gain,...fields.dy].map(f=>f.buffer))}
  else root.setTimeout(()=>{try{const out=P().render(s.analysis,fields,{ipdLock});this.onWorker({kind:'result',id:s.id,job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite})}catch(error){this.onWorker({kind:'error',id:s.id,job,message:String(error?.message||error)})}},0);
  this.sync();return p;
 }
 onWorker(d){
  const p=this.pending;
  if(!p||d.job!==p.job)return;/* superseded */
  this.pending=null;
  const s=this.session;
  if(d.kind==='error'||s!==p.session||d.id!==s?.id){if(d.kind==='error'){console.warn('[Spectral Paint] render failed:',d.message);this.ed.setStatus('Spectral render failed: '+d.message)}p.resolve(false);this.sync();return}
  s.preview=d.channels;
  const doc=s.doc;
  if(!s.work)s.work=doc.channels.map(ch=>ch.slice());
  for(let c=0;c<s.C;c++)s.work[c].set(d.channels[c],s.a);
  s.asset=s.C>1?{channelCount:2,leftSamples:s.work[0],rightSamples:s.work[1],monoSamples:s.work[0],sampleRate:s.sr}:{channelCount:1,leftSamples:s.work[0],monoSamples:s.work[0],sampleRate:s.sr};
  s.rendered=true;s.renderedVersion=p.version;
  if(d.peak>1)this.ed.setStatus(`Spectral preview peaks at ${(20*Math.log10(d.peak)).toFixed(1)} dBFS: lower the intensity or apply gain later.`);
  this.ed.options.onViewChange?.();this.sync();p.resolve(true);
 }
 /** the shown waveform/spectrum: the preview while a session with edits is open */
 displayAsset(asset){const s=this.session;if(!s?.asset||!this.dirty)return asset;const ed=this.ed;return asset&&(asset===ed.committedAsset||asset===ed.source?.sourceAsset)?s.asset:asset}
 previewChannels(){return this.hasPreview()?this.session.work:null}
 /* ---------- strokes ---------- */
 /** pointer → session coordinates; a stroke keeps the lane it started in (lane given), so crossing into the other lane does not jump in frequency */
 geometry(clientX,clientY,lockLane=null){
  const ed=this.ed,doc=ed.doc,canvas=ed.options.detailCanvas,rect=canvas.getBoundingClientRect(),view=doc.viewport,span=Math.max(1,view.end-view.start);
  const stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height,y=clientY-rect.top,lane=lockLane??(stereo&&y>=laneH?1:0);
  const u=clamp(1-(y-lane*laneH)/laneH,0,1),frame=view.start+clamp((clientX-rect.left)/rect.width,0,1)*span;
  return {rect,laneH,lane,u,frame,framesPerPx:span/rect.width,stereo};
 }
 pointerDown(event){
  const ed=this.ed;
  if(!this.painting()||event.button!==0||!ed.doc||ed.goldenMoveArmed)return false;
  const region=ed.selectionPointerRegion(event);
  if(region==='move'||region==='resize-left'||region==='resize-right')return false;/* the purple mask handles stay grabbable */
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  if(ed.nodes?.length){ed.warnUnappliedFx('Spectral paint');return true}
  const s=this.ensureSession();if(!s){this.sync();return true}
  const core=P(),g=this.geometry(event.clientX,event.clientY);
  const chans=ed.channel==='all'||s.C<2?[...Array(s.C).keys()]:[ed.channel==='R'?1:0];
  const n=s.lay.frames*core.ROWS;
  this.stroke={id:event.pointerId,chans,base:{gain:s.fields.gain.map(f=>f.slice()),dy:s.fields.dy.map(f=>f.slice())},weight:new Float32Array(n),
   box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},last:{x:event.clientX,y:event.clientY,u:g.u},lane:g.lane};
  this.dab(g,event,0);
  const move=e=>{if(e.pointerId!==this.stroke?.id)return;e.stopPropagation();this.strokeTo(e)};
  const up=e=>{if(e.pointerId!==this.stroke?.id)return;e.stopPropagation();finish()};
  const finish=()=>{root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);this.endStroke()};
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  return true;
 }
 strokeTo(e){
  const st=this.stroke;if(!st)return;
  const dx=e.clientX-st.last.x,dy=e.clientY-st.last.y,dist=Math.hypot(dx,dy),steps=Math.max(1,Math.ceil(dist/Math.max(2,this.size*.25)));
  const g1=this.geometry(e.clientX,e.clientY,st.lane),dU=(g1.u-st.last.u)/steps;
  for(let i=1;i<=steps;i++){const t=i/steps;this.dab(this.geometry(st.last.x+dx*t,st.last.y+dy*t,st.lane),e,dU)}
  st.last={x:e.clientX,y:e.clientY,u:g1.u};this.hover={x:e.clientX,y:e.clientY};this.requestDraw();
 }
 /** one brush imprint; dU = vertical pointer motion (log axis units) for Morph Push */
 dab(g,e,dU){
  const s=this.session,st=this.stroke,core=P(),R=core.ROWS,M=s.lay.frames;
  const col=(g.frame-(s.lay.first+core.N/2))/core.HOP,row=g.u*(R-1);
  const rc=Math.max(.5,this.size*g.framesPerPx/core.HOP),rr=Math.max(.5,this.size/g.laneH*(R-1));
  const c0=Math.max(0,Math.floor(col-rc)),c1=Math.min(M-1,Math.ceil(col+rc)),r0=Math.max(0,Math.floor(row-rr)),r1=Math.min(R-1,Math.ceil(row+rr));
  if(c0>c1||r0>r1)return;
  const inner=Math.min(.98,this.hardness),I=this.intensity,tool=this.tool,cut=tool==='brush'&&e.altKey,restore=tool==='eraser'&&this.eraserMode==='restore';
  const boostDb=24*I*(cut?-1:1);
  for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
   const d=Math.hypot((c-col)/rc,(r-row)/rr);if(d>=1)continue;
   let w=d<=inner?1:(1-d)/(1-inner);w=w*w*(3-2*w);
   const i=c*R+r;
   if(tool!=='morph'){if(w<=st.weight[i])continue;st.weight[i]=w}
   for(const ch of st.chans){
    const G=s.fields.gain[ch],D=s.fields.dy[ch],g0=st.base.gain[ch][i],d0=st.base.dy[ch][i];
    if(tool==='brush')G[i]=g0*Math.pow(10,boostDb*w/20);
    else if(tool==='eraser'&&!restore)G[i]=g0*Math.max(0,1-I*w);
    else if(restore){G[i]=g0+(1-g0)*I*w;D[i]=d0*(1-I*w)}
    else if(tool==='morph')D[i]=clamp(D[i]+dU*w*I*1.6,-.5,.5);
   }
  }
  const b=st.box;b.c0=Math.min(b.c0,c0);b.c1=Math.max(b.c1,c1);b.r0=Math.min(b.r0,r0);b.r1=Math.max(b.r1,r1);
  this.updateVis(c0,c1,r0,r1);
 }
 endStroke(){
  const st=this.stroke,s=this.session;this.stroke=null;
  if(!st||!s||st.box.c1<0)return;
  const {c0,c1,r0,r1}=st.box,R=P().ROWS,cut=(f)=>{const o=new Float32Array((c1-c0+1)*(r1-r0+1));let k=0;for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++)o[k++]=f[c*R+r];return o};
  const entry={box:st.box,chans:st.chans,before:st.chans.map(ch=>({gain:cut(st.base.gain[ch]),dy:cut(st.base.dy[ch])})),after:st.chans.map(ch=>({gain:cut(s.fields.gain[ch]),dy:cut(s.fields.dy[ch])}))};
  this.undoStack.push(entry);this.redoStack=[];s.version++;
  this.ed.setStatus(`Spectral stroke ${this.undoStack.length} · rendering the preview (Phase-Warp)… Play, Loop and B · Project hear it; Apply Spectral writes it.`);
  this.scheduleRender();
 }
 writeEntry(entry,which){
  const s=this.session,{c0,c1,r0,r1}=entry.box,R=P().ROWS;
  entry.chans.forEach((ch,k)=>{const src=entry[which][k];let n=0;for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){s.fields.gain[ch][c*R+r]=src.gain[n];s.fields.dy[ch][c*R+r]=src.dy[n];n++}});
  this.updateVis(c0,c1,r0,r1);
 }
 undo(){
  if(!this.undoStack.length||!this.session)return false;
  const e=this.undoStack.pop();this.writeEntry(e,'before');this.redoStack.push(e);this.session.version++;
  if(!this.undoStack.length){this.session.preview=null;this.session.asset=null;this.ed.options.onViewChange?.();this.ed.setStatus('All spectral strokes undone · the original audio shows again (Redo brings them back).')}
  else{this.ed.setStatus('Spectral stroke undone.');this.scheduleRender()}
  this.sync();return true;
 }
 redo(){
  if(!this.redoStack.length||!this.session)return false;
  const e=this.redoStack.pop();this.writeEntry(e,'after');this.undoStack.push(e);this.session.version++;this.ed.setStatus('Spectral stroke redone.');this.scheduleRender();return true;
 }
 clear(){if(!this.session)return;this.discard('Spectral edits cleared · the original audio is untouched.')}
 async apply(){
  const s=this.session,ed=this.ed;if(!s||!this.dirty)return;
  if(ed.doc!==s.doc){this.discard('The audio changed: the open spectral edits were discarded.');return}
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.pending||s.renderedVersion!==s.version){this.applyBtn&&(this.applyBtn.disabled=true);ed.setStatus('Finishing the spectral render…');if(!await this.renderNow())return}
  if(this.session!==s||ed.doc!==s.doc)return;
  const core=root.__XenWaveCoreW01,doc=s.doc;
  const untouched=c=>{const g=s.fields.gain[c],d=s.fields.dy[c];for(let i=0;i<g.length;i++)if(g[i]!==1||d[i]!==0)return false;return true};
  const channels=doc.channels.map((orig,c)=>{if(c>=s.C||untouched(c))return orig;const out=orig.slice();out.set(s.preview[c],s.a);return out});
  const edited=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:s.sr,selection:{start:s.a,end:s.b}},{label:'spectral paint'});
  const strokes=this.undoStack.length;
  this.applying=true;this.session=null;this.undoStack=[];this.redoStack=[];
  try{await ed.publish(edited,`Spectral paint applied (${strokes} stroke${strokes>1?'s':''}, Phase-Warp)`)}finally{this.applying=false}
  this.sync();
 }
 /* ---------- overlay: session frame, edit tint, brush ring ---------- */
 updateVis(c0,c1,r0,r1){
  const s=this.session;if(!s)return;const R=P().ROWS,M=s.lay.frames;
  for(let ch=0;ch<s.C;ch++){
   let v=s.vis[ch];if(!v){v=s.vis[ch]=document.createElement('canvas');v.width=M;v.height=R}
   const g=v.getContext('2d'),w=c1-c0+1,h=r1-r0+1,img=g.createImageData(w,h),px=img.data,G=s.fields.gain[ch],D=s.fields.dy[ch];
   for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
    const i=c*R+r,o=((r1-r)*w+(c-c0))*4,gain=G[i],dy=D[i];
    let cr=0,cg=0,cb=0,a=0;
    const moved=Math.min(1,Math.abs(dy)*R/10);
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
  if(!el||!el.isConnected){el=this.overlay=$('canvas',{class:'xwe-paint-overlay','aria-hidden':'true'});parent.classList.add('xwe-playhead-owner');parent.append(el)}
  const c=canvas.getBoundingClientRect(),p=parent.getBoundingClientRect();
  if(el.width!==canvas.width||el.height!==canvas.height){el.width=canvas.width;el.height=canvas.height}
  Object.assign(el.style,{left:(c.left-p.left+parent.scrollLeft)+'px',top:(c.top-p.top+parent.scrollTop)+'px',width:c.width+'px',height:c.height+'px'});
  return {el,rect:c};
 }
 requestDraw(){if(this.frame)return;this.frame=root.requestAnimationFrame?.(()=>{this.frame=0;this.draw()})||0}
 draw(){
  const ed=this.ed,doc=ed.doc,show=this.spectral()&&!!ed.overlay&&!!doc&&(this.painting()||this.dirty);
  if(!show){if(this.overlay)this.overlay.style.display='none';return}
  const o=this.ensureOverlay();if(!o)return;const {el,rect}=o;el.style.display='block';
  const ctx=el.getContext('2d'),W=el.width,H=el.height,k=W/Math.max(1,rect.width),view=doc.viewport,span=Math.max(1,view.end-view.start),X=f=>(f-view.start)/span*W;
  ctx.clearRect(0,0,W,H);
  const s=this.session,stereo=doc.channels.length===2,laneH=stereo?H/2:H;
  if(s){
   const core=P(),x0=X(s.a),x1=X(s.b);
   ctx.fillStyle='rgba(2,6,23,.38)';if(x0>0)ctx.fillRect(0,0,Math.min(W,x0),H);if(x1<W)ctx.fillRect(Math.max(0,x1),0,W-Math.max(0,x1),H);
   const fresh=!!this.stroke||!!this.pending||!!this.renderTimer||!s.rendered;
   ctx.save();ctx.globalAlpha=fresh?.95:.16;ctx.imageSmoothingEnabled=true;/* after the render the spectrum shows the RESULT; the tint only hints where was painted */
   const cx0=X(s.lay.first+core.N/2-core.HOP/2),cw=X(s.lay.first+core.N/2-core.HOP/2+s.lay.frames*core.HOP)-cx0;
   for(let ch=0;ch<s.C;ch++)if(s.vis[ch])ctx.drawImage(s.vis[ch],cx0,ch*laneH,cw,laneH);
   ctx.restore();
   ctx.save();ctx.strokeStyle='rgba(103,232,249,.8)';ctx.lineWidth=1.2*k;ctx.setLineDash([5*k,4*k]);ctx.strokeRect(x0+.5,.5,x1-x0-1,H-1);ctx.restore();
  }
  if(this.pending||this.renderTimer){const t=(performance.now()%1100)/1100;ctx.fillStyle='rgba(103,232,249,.9)';ctx.fillRect(t*W*1.3-W*.3,H-2*k,W*.3,2*k);this.requestDraw()}
  if(this.hover&&this.painting()){
   const hx=(this.hover.x-rect.left)*k,hy=(this.hover.y-rect.top)*k,r=this.size*k;
   if(hx>=-r&&hx<=W+r&&hy>=0&&hy<=H){
    ctx.save();ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.3*k;ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=3*k;
    ctx.beginPath();ctx.arc(hx,hy,r,0,Math.PI*2);ctx.stroke();
    if(this.hardness<.95){ctx.globalAlpha=.45;ctx.setLineDash([3*k,3*k]);ctx.beginPath();ctx.arc(hx,hy,r*Math.max(.05,this.hardness),0,Math.PI*2);ctx.stroke()}
    if(this.tool==='morph'){ctx.setLineDash([]);ctx.globalAlpha=.9;ctx.beginPath();ctx.moveTo(hx,hy-r*.55);ctx.lineTo(hx,hy+r*.55);ctx.moveTo(hx-4*k,hy-r*.55+4*k);ctx.lineTo(hx,hy-r*.55);ctx.lineTo(hx+4*k,hy-r*.55+4*k);ctx.moveTo(hx-4*k,hy+r*.55-4*k);ctx.lineTo(hx,hy+r*.55);ctx.lineTo(hx+4*k,hy+r*.55-4*k);ctx.stroke()}
    const g=this.geometry(this.hover.x,this.hover.y),hz=P().uToHz(g.u,doc.sampleRate);
    ctx.setLineDash([]);ctx.globalAlpha=1;ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';
    ctx.fillText(hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz',hx+r+4*k,hy-2*k);
    ctx.restore();
   }
  }
 }
 unmount(){if(this.stroke)this.endStroke();if(this.overlay)this.overlay.style.display='none';this.bar=null;const c=this.ed.options.detailCanvas;if(c)delete c.dataset.xwePaintTool}
 dispose(){this.unmount();const c=this.ed.options.detailCanvas;c?.removeEventListener('pointermove',this.onHover);c?.removeEventListener('pointerleave',this.onLeave);this.overlay?.remove();this.overlay=null;this.dropWorker();this.session=null}
}
root.__XenSpectralPaint=Object.freeze({create:editor=>new SpectralPaint(editor),MAX_SEC});
})(typeof window!=='undefined'?window:globalThis);
