/*
 * Wave Spectral Paint (Part 4/4) — Strokes, Visualization Overlay, Fast Cursor Sprites & Export
 * Final sequential slice inside `js-015d2-xen-chunk-wave-spaint` (`source-manifest.json`).
 * Covers Brush/Morph/Star/Lift/Line/Stamp strokes, Canvas draw/liveImage, HW/GPU Cursors & Layer Bridge.
 */
 /* ---------- geometry ---------- */
 /** pointer → session coordinates in the visible frequency window; a stroke keeps the lane it started in */
 geometry(clientX,clientY,lockLane=null,cachedRect=null){
  const ed=this.ed,doc=ed.doc,canvas=this.targetCanvas(),g0=this._ovGeo;
  const rect=cachedRect||(g0&&g0.canvas===canvas&&g0.rect?.width>0&&performance.now()-g0.at<15000?g0.rect:canvas.getBoundingClientRect());
  const view=this.activeViewport(),span=Math.max(1,view.end-view.start),f=this.fv();
  const stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height,y=clientY-rect.top,lane=lockLane??(stereo&&y>=laneH?1:0);
  const uRaw=f.lo+(f.hi-f.lo)*(1-(y-lane*laneH)/laneH),u=clamp(uRaw,0,1),xNorm=(clientX-rect.left)/rect.width,frameRaw=view.start+xNorm*span,frame=view.start+clamp(xNorm,0,1)*span;
  return {rect,laneH,lane,u,uRaw,laneLocked:lockLane!=null,frame,frameRaw,framesPerPx:span/rect.width,uPerPx:(f.hi-f.lo)/laneH,stereo};
 }
 /* ---------- strokes ---------- */
 pointerDown(event){
  const ed=this.ed;
  if(!this.painting()||event.button!==0||!ed.doc||ed.goldenMoveArmed)return false;
  if(this.applying){event.preventDefault();event.stopPropagation();return true}
  if(this.stroke&&this.stroke.id!==event.pointerId)this.finishActiveStroke?.();
  /* while a painting tool is chosen the whole spectrum belongs to the brush: the purple mask is moved / resized on the Taktometer (or with the Mask tool, V).
     Offline Effect Chain stages no longer block Spectral Paint — they feed the FX Brush directly and are preserved cleanly on Apply Spectral. */
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  this._ovGeo=null;
  if(this._spaceHeld)this._spaceUsed=true;
  this.loupeStop();
  if(this.tool==='partial'){this.partialDown(event);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&this.cloneShape==='lasso'&&(event.altKey||!this.cloneLasso)){this.cloneLassoGesture(event);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&this.cloneShape!=='lasso'&&event.altKey){const g=this.geometry(event.clientX,event.clientY,this.laneLock);this.cloneSrc={frame:g.frame,u:g.u,lane:g.lane};this.cloneOff=null;this.notice('Clone source set at '+(g.frame/this.ed.doc.sampleRate).toFixed(2)+' s · '+Math.round(P().uToHz(g.u,this.ed.doc.sampleRate))+' Hz — now paint where it should appear.',3000);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&this.cloneShape!=='lasso'&&!this.cloneSrc){this.notice('Clone: Alt-click the place to copy from first.',2800);return true}
  if(this.tool==='donorExtract'){if(this.extractShape==='lasso')this.extractLassoGesture(event);else this.captureGesture(event);return true}
  if(this.tool==='stamp'&&this.stampPhase!=='selecting')this.syncStampFromPad();/* STAMP-PAD-01: the stamp follows its motif's Scratchpad edits */
  if(this.tool==='stamp'&&(this.stampPhase==='selecting'||!this.stamp)){this.captureGesture(event);return true}
  if(this.tool==='timbre'&&(this.stampPhase==='selecting'||!this.timbreSource())){this.captureGesture(event);return true}
  if(this.tool==='donor'&&!this.donorSlot){this.setTool('donorExtract');this.notice('No donor loaded yet — switched to Extract Timbre. Trace a Lasso, drag a Box, or click From Mask.',3800);return true}
  const g=this.geometry(event.clientX,event.clientY,this.laneLock);
  /* at least 1 s (and the brush / the stamp) of room around the stroke, so nothing thins out at a window edge */
  const brushSpan=()=>Math.ceil(this.tool==='stamp'&&this.stamp?this.stampPlace(g,event.shiftKey).ex*P().HOP:this.size*g.framesPerPx);
  const margin=()=>{const sr=this.ed.doc.sampleRate,cl=this.tool==='clone'?(this.cloneMode==='clone'&&this.cloneShape==='lasso'&&this.cloneLasso?Math.max(Math.abs(g.frame-this.cloneLasso.f0),Math.abs(g.frame-this.cloneLasso.f1)):this.cloneMode==='heal'?this.size*2*g.framesPerPx:Math.max(Math.abs(this.cloneOffset(g,'hover',false)?.frame||0),this.cloneSrc?Math.abs(g.frame-this.cloneSrc.frame):0)):0,st=this.tool==='stamp'&&this.stamp?this.stampPlace(g,event.shiftKey).ex*P().HOP:0;return Math.round(Math.max(sr,this.size*g.framesPerPx+sr*.5,st+sr*.5,cl+this.size*g.framesPerPx+sr*.25))};
  const s=this.ensureSession(g.frame,margin(),brushSpan());
  if(!s){
   if(this.autoApply){
    /* the open window is being applied: keep the gesture, replay it in the new window as soon as that is ready */
    const id=event.pointerId,first={clientX:event.clientX,clientY:event.clientY,altKey:event.altKey,shiftKey:event.shiftKey,pointerId:id,button:0},buf=[];let released=false;
    const keep=e=>{if(e.pointerId!==id)return;e.stopPropagation();buf.push({clientX:e.clientX,clientY:e.clientY,altKey:e.altKey,shiftKey:e.shiftKey,pointerId:id})};
    const rel=e=>{if(e.pointerId!==id)return;e.stopPropagation();released=true};
    root.addEventListener('pointermove',keep,true);root.addEventListener('pointerup',rel,true);root.addEventListener('pointercancel',rel,true);
    this.autoApply.then(ok=>{
     root.removeEventListener('pointermove',keep,true);root.removeEventListener('pointerup',rel,true);root.removeEventListener('pointercancel',rel,true);
     if(!ok||this.applying)return;
     const s2=this.ensureSession(this.geometry(first.clientX,first.clientY,this.laneLock).frame,margin(),brushSpan());if(!s2)return;
     this.startStroke(first,s2);for(const e of buf)this.strokeTo(e);
     if(released)this.finishStroke?.();
    });
   }
   this.sync();return true;
  }
  const al=this.activeLayer(s);
  if(al)s.fields=al.fields;
  if(al?.locked){
   this.notice(`Layer "${al.name}" is locked — unlock it or select another layer in Layers.`,3200);
   this.sync();return true;
  }
  if(al&&!al.visible&&!(LAY()?.hasAnySolo(s.layers)&&al.solo)){
   this.notice(`Layer "${al.name}" is hidden — click its eye icon to reveal or select another layer.`,3200);
   this.sync();return true;
  }
  this.startStroke(event,s);return true;
 }
 /** CLONE-LASSO-01 · trace the clone source: a freehand lasso around the structure (frame / u per point, on the lane where it starts) */
 cloneLassoGesture(event){
  this._abortGesture?.();
  const g0=this.geometry(event.clientX,event.clientY,this.laneLock),id=event.pointerId;
  this.cloneTrace={lane:g0.lane,pts:[{x:event.clientX,y:event.clientY,frame:g0.frame,u:g0.u}]};
  const cleanup=()=>{root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);if(this._abortGesture===abort)this._abortGesture=null};
  const abort=()=>{cleanup();this.cloneTrace=null;this.requestDraw()};
  const move=e=>{if(e.pointerId!==id||!this.cloneTrace)return;e.stopPropagation();const pts=this.cloneTrace.pts,last=pts[pts.length-1];
   if(Math.hypot(e.clientX-last.x,e.clientY-last.y)<3)return;const g=this.geometry(e.clientX,e.clientY,this.cloneTrace.lane);pts.push({x:e.clientX,y:e.clientY,frame:g.frame,u:g.u});
   this.hover={...(this.hover||{}),x:e.clientX,y:e.clientY};this.requestDraw()};
  const up=e=>{if(e.pointerId!==id)return;e.stopPropagation();cleanup();
   const tr=this.cloneTrace;this.cloneTrace=null;
   if(!tr||e.type!=='pointerup'){this.requestDraw();return}
   const pts=tr.pts;let area=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];area+=a.x*b.y-b.x*a.y}area=Math.abs(area)/2;
   if(pts.length<4||area<120){this.notice('Lasso: trace around the structure to copy (a closed loop, not just a click).',2800);this.requestDraw();return}
   /* centroid of the polygon (area-weighted), in frames / u */
   let A=0,cf=0,cu=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],cr=a.frame*b.u-b.frame*a.u;A+=cr;cf+=(a.frame+b.frame)*cr;cu+=(a.u+b.u)*cr}
   if(Math.abs(A)>1e-12){cf/=3*A;cu/=3*A}else{cf=pts.reduce((v,q)=>v+q.frame,0)/pts.length;cu=pts.reduce((v,q)=>v+q.u,0)/pts.length}
   let f0=Infinity,f1=-Infinity,u0=Infinity,u1=-Infinity;
   for(let i=0;i<pts.length;i++){const q=pts[i];if(q.frame<f0)f0=q.frame;if(q.frame>f1)f1=q.frame;if(q.u<u0)u0=q.u;if(q.u>u1)u1=q.u}
   this.cloneLasso={lane:tr.lane,pts:pts.map(q=>({frame:q.frame,u:q.u})),cf,cu,f0,f1,u0,u1};
   const sr=this.ed.doc.sampleRate;
   this.notice('Lasso set ('+((this.cloneLasso.f1-this.cloneLasso.f0)/sr).toFixed(2)+' s · '+Math.round(P().uToHz(this.cloneLasso.u0,sr))+'–'+Math.round(P().uToHz(this.cloneLasso.u1,sr))+' Hz) — click where the copy should go (hold and drag to place it) · Alt-drag: a new lasso · right-click: clear.',4200);
   this.requestDraw()};
  this._abortGesture=abort;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  this.requestDraw();
 }
 /** the lasso as weights over session cells (inside = 1, a soft rim of (1 − Hardness) × 18 px inside the outline, outside = 0) × the
     background's gain there (an erased spot stays erased when it is copied) */
 cloneLassoMask(L,g,chans){
  const s=this.session,core=P(),R=core.ROWS,HOP=core.HOP,M=s.lay.frames,F=s.fields;
  const col=f=>(f-(s.lay.first+core.N/2))/HOP,pc=L.pts.map(q=>[col(q.frame),q.u*(R-1)]);
  let minC=Infinity,maxC=-Infinity,minR=Infinity,maxR=-Infinity;
  for(let i=0;i<pc.length;i++){const qc=pc[i][0],qr=pc[i][1];if(qc<minC)minC=qc;if(qc>maxC)maxC=qc;if(qr<minR)minR=qr;if(qr>maxR)maxR=qr}
  const c0=Math.max(0,Math.floor(minC)),c1=Math.min(M-1,Math.ceil(maxC)),r0=Math.max(0,Math.floor(minR)),r1=Math.min(R-1,Math.ceil(maxR));
  if(c0>c1||r0>r1)return null;
  const sx=HOP/g.framesPerPx,sy=1/((R-1)*g.uPerPx),feather=2+(1-(this.profile==='hard'?1:this.hardness))*18,w=c1-c0+1,h=r1-r0+1,n=pc.length;
  const P2=pc.map(q=>[q[0]*sx,q[1]*sy]),base=new Float32Array(w*h);
  for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
   const x=c*sx,y=r*sy;let inside=false,d2=Infinity;
   for(let i=0,j=n-1;i<n;j=i++){const [xi,yi]=P2[i],[xj,yj]=P2[j];
    if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
    const ex=xi-xj,ey=yi-yj,L2=ex*ex+ey*ey,t=L2>0?clamp(((x-xj)*ex+(y-yj)*ey)/L2,0,1):0,dx=xj+t*ex-x,dy=yj+t*ey-y,dd=dx*dx+dy*dy;if(dd<d2)d2=dd}
   if(!inside)continue;const t=Math.min(1,Math.sqrt(d2)/feather);base[(c-c0)*h+(r-r0)]=t*t*(3-2*t)}
  const mask=chans.map(ch=>{const m=new Float32Array(w*h);for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){const i=(c-c0)*h+(r-r0);if(base[i])m[i]=base[i]*Math.max(0,F.gain[ch][c*R+r])}return m});
  return {c0,r0,w,h,mask};
 }
 /** CLONE-LASSO-01 · place the lasso's content at the pointer (the lasso centre follows it; axis lock / ♪ / Replace / Layer as for the
     brush clone). Every move rewrites the copy from the state before the stroke, so the copy can be dragged into place. */
 cloneLassoDab(g){
  const st=this.stroke,s=this.session,L=this.cloneLasso,Z=st.lasso;if(!s||!L||!Z)return;
  const core=P(),R=core.ROWS,HOP=core.HOP,M=s.lay.frames,F=s.fields,I=this.intensity,layer=this.cloneMix==='layer',warp=this.cloneMix==='warp';
  const off=this.cloneOffset(g,'dab',false);if(!off)return;st.off=off;
  const key=off.frame.toFixed(1)+'|'+off.u.toFixed(6);if(key===Z.key)return;Z.key=key;
  if(!Z.mask){Z.mask=this.cloneLassoMask(L,g,st.chans);if(!Z.mask){this.notice('Clone lasso: the traced structure lies outside the compute window — trace it again near where you work.',3500);return}
   const sr=this.ed.doc.sampleRate,colF=s.lay.first+core.N/2;if(L.f0<colF-HOP||L.f1>colF+(M-1)*HOP+HOP)this.notice('Clone lasso: part of the traced structure lies outside the '+MAX_SEC+' s compute window and is left out.',3500)}
  const {c0,r0,w,h,mask}=Z.mask,dcol=clamp(off.frame/HOP,-M,M),drow=off.u*(R-1),du=clamp(off.u,-1,1);
  const P0=Z.prev;
  const names=warp?['dx','dy']:['lx','ly','lg','lv'];
  if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b)continue;const o=c*R;for(const n of names){if(!b[n])continue;for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++)F[n][ch][o+r]=b[n][ch][r]}}
  const t0=Math.max(0,Math.floor(c0+dcol)-1),t1=Math.min(M-1,Math.ceil(c0+w-1+dcol)+1),q0=Math.max(0,Math.floor(r0+drow)-1),q1=Math.min(R-1,Math.ceil(r0+h-1+drow)+1);
  const samp=(A,x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi;let v=0;for(const [ox,oy,k] of [[0,0,(1-fx)*(1-fy)],[1,0,fx*(1-fy)],[0,1,(1-fx)*fy],[1,1,fx*fy]]){const X=xi+ox,Y=yi+oy;if(k>0&&X>=0&&X<w&&Y>=0&&Y<h)v+=k*A[X*h+Y]}return v};
  if(t0<=t1&&q0<=q1)for(let c=t0;c<=t1;c++)for(let r=q0;r<=q1;r++)for(let k=0;k<st.chans.length;k++){
   const wv=samp(mask[k],c-dcol-c0,r-drow-r0);if(!(wv>1e-4))continue;
   if(!st.base.has(c))this.saveCol(c);const ch=st.chans[k],b=st.base.get(c),i=c*R+r;
   if(warp){const ww=Math.min(1,wv),dw=clamp(du,-.5,.5);F.dx[ch][i]=b.dx[ch][r]+(dcol-b.dx[ch][r])*ww;F.dy[ch][i]=b.dy[ch][r]+(dw-b.dy[ch][r])*ww;continue}/* Warp: the lasso's soft rim bulges in like the brush edge */
   const kk=clamp(wv*(layer?I:1),0,1);if(kk<b.lg[ch][r])continue;
   F.lg[ch][i]=kk;F.lx[ch][i]=dcol;F.ly[ch][i]=du;if(!layer)F.lv[ch][i]=Math.max(b.lv[ch][r],kk)}
  const d0=P0?Math.min(P0.c0,t0):t0,d1=P0?Math.max(P0.c1,t1):t1,e0=P0?Math.min(P0.r0,q0):q0,e1=P0?Math.max(P0.r1,q1):q1;
  Z.prev={c0:t0,c1:t1,r0:q0,r1:q1};this.liftDirty(d0,d1,e0,e1);
 }
 /** CLONE-02 · the clone offset (target − source; frames, log-axis u) for a brush position g. phase: 'hover' (preview), 'start' (a
     stroke begins: Aligned fixes it once, Per stroke anew), 'dab' (Pinned: every imprint reads around the source point). Axis locks
     drop the other component; ♪ snaps the pitch part to whole semitones. Heal: right next to the brush (Alt: the other side). */
 cloneOffset(g,phase,alt){
  const fEff=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame,uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u;
  if(this.cloneMode==='heal')return {frame:this.size*2*g.framesPerPx*(alt?-1:1),u:0};
  const src=this.cloneShape==='lasso'?(this.cloneLasso?{frame:this.cloneLasso.cf,u:this.cloneLasso.cu,lasso:true}:null):this.cloneSrc;if(!src)return null;
  let off;
  if(src.lasso)off={frame:fEff-src.frame,u:uEff-src.u};/* the lasso's centre follows the pointer */
  else if(this.cloneAlign==='aligned'){if(this.cloneOff)off=this.cloneOff;else{off={frame:fEff-src.frame,u:uEff-src.u};if(phase==='start')this.cloneOff=off}}
  else if(this.cloneAlign==='stroke'&&phase!=='hover'&&phase!=='start'&&this.stroke?.off0)off=this.stroke.off0;
  else off={frame:fEff-src.frame,u:uEff-src.u};
  let fr=this.cloneAxis==='pitch'?0:off.frame,du=this.cloneAxis==='time'?0:off.u;
  if(this.cloneSnap&&du){const sr=this.ed.doc.sampleRate,semi=Math.log(2)/12/Math.log(P().maxHz(sr)/P().MIN_HZ);du=Math.round(du/semi)*semi}
  return {frame:fr,u:du};
 }
 /** begins a stroke at a pointer position (a real event or a replayed one) and follows the pointer until it is released */
 startStroke(event,s){
  if(this.bypassPreview){this.bypassPreview=false;this.notifySurfaceRedraw()}
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  const al=this.activeLayer(s);
  if(al&&s.fields!==al.fields)s.fields=al.fields;
  SPEC()?.setInteractivePriority?.('stroke');
  const startGeo=this.cachedGeo(true);
  const ed=this.ed,g=this.geometry(event.clientX,event.clientY,this.laneLock,startGeo?.rect||null),tool=this.tool;
  const chans=this.paintChans(g.lane);
  this.ensureFields(this.fieldsFor(tool));
  if(tool==='fx'||(tool==='gradient'&&this.gradTool==='fx'))this.prewarmFx();
  /* copy-on-write: a column's fields are saved the first time this stroke touches it (undo needs only those) */
  this.stroke={id:event.pointerId,t0:performance.now(),tool,chans,geo:startGeo,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},start:{x:event.clientX,y:event.clientY,u:g.u,uRaw:g.uRaw,frame:g.frame,frameRaw:g.frameRaw},
   last:{x:event.clientX,y:event.clientY,u:g.u,uRaw:g.uRaw,frame:g.frame,frameRaw:g.frameRaw},lane:g.lane,alt:event.altKey,shift:event.shiftKey};
  if(tool==='donor'&&this.donorSlot){this.lastDonorCol=Math.round(this.brushAt(g).col);s.donorAnchor||(s.donorAnchor={});if(s.donorAnchor[this.donorSlot]==null)s.donorAnchor[this.donorSlot]=Math.round(this.brushAt(g).col)}/* the donor's time 0 sits where it is first painted */
  if(tool==='clone'){this.stroke.off=this.cloneOffset(g,'start',event.altKey);this.stroke.off0=this.stroke.off;if(this.cloneMode==='clone'&&this.cloneShape==='lasso'&&this.cloneLasso)this.stroke.lasso={key:'',prev:null,mask:null}}
  if(tool==='stamp'){this.placeStamp(g);this.endStroke();return}/* one click = one stamp = one undo step */
  this.penInput(event);
  if(tool==='morph'&&this._spaceHeld&&this.morphCrossMode==='pin'){this.ensureFields(['pin']);this.stroke.pinPaint=true}
  else if(tool==='morph'&&STAR_MODES.has(this.morphMode)){if(!this.starBegin(g,this._spaceHeld,event.altKey))this.stroke.liftAborted=true}
  else if(tool==='morph'&&this._spaceHeld&&this.morphMode!=='relax'){if(!this.liftBegin(g,event.altKey))this.stroke.liftAborted=true}
  if(tool!=='line'&&tool!=='gradient'&&!this.stroke.liftAborted)this.dab(g,0,0);
  const timed=tool==='morph'&&!this.stroke.pinPaint&&!this.stroke.liftAborted&&this.morphMode!=='push'&&!STAR_MODES.has(this.morphMode)||tool==='spray'||AIR_TOOLS.has(tool)&&this.flow<1;
  if(timed){this.stroke.lastTick=performance.now();this.tick=root.setInterval(()=>{const st=this.stroke;if(!st)return;const now=performance.now();
   /* airbrush / held tools build up with the time that really passed, not with the number of timer ticks (a busy page ticks less often) */
   this.flowScale=Math.min(8,Math.max(.25,(now-st.lastTick)/TICK_MS));st.lastTick=now;const gg=this.geometry(st.last.x,st.last.y,st.lane,this._ovGeo?.rect||st.geo?.rect||null);this.dab(gg,0,0);this.flowScale=1;this.requestDraw()},TICK_MS)}
  /* Whole-patch drag modes (Space-Lift, Chaos-Stern, Clone-Lasso) recompute the full patch directly from st.base at the latest pointer position —
     coalesced intermediate samples would recompute the entire patch redundantly and stall the main thread. */
  const move=e=>{
   const st=this.stroke;if(!st||e.pointerId!==st.id)return;
   e.stopPropagation();st.alt=e.altKey;st.shift=e.shiftKey;
   const wholePatch=!!(st.lift||st.star||st.lasso||st.liftAborted);
   if(wholePatch){this.penInput(e);this.strokeTo(e,false);return}
   const samples=typeof e.getCoalescedEvents==='function'?e.getCoalescedEvents():null;
   const list=samples&&samples.length?samples:[e];
   let budget=64;
   for(let i=0;i<list.length;i++){const ev=list[i],last=i===list.length-1;if(!last&&budget<=0)continue;this.penInput(ev);budget-=this.strokeTo(ev,!last,last?Math.max(1,budget):budget)}
  };
  const up=e=>{if(e.pointerId!==this.stroke?.id)return;e.stopPropagation();finish()};
  const finish=()=>{this.finishStroke=null;root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);if(this.tick){root.clearInterval(this.tick);this.tick=0}this.endStroke()};
  this.finishStroke=finish;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  this.requestDraw();
 }
 strokeTo(e,deferVisual=false,maxSteps=64){
  const st=this.stroke;if(!st)return 0;
  const geo=this._ovGeo||st.geo||this.cachedGeo();
  st.geo=geo;
  const rect=geo?.rect||this.targetCanvas()?.getBoundingClientRect?.()||null;
  if(st.tool==='line'||st.tool==='gradient'||st.liftAborted){const g=this.geometry(e.clientX,e.clientY,st.lane,rect);st.last={x:e.clientX,y:e.clientY,u:g.u,uRaw:g.uRaw,frame:g.frame,frameRaw:g.frameRaw};this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};if(!deferVisual){this.updateCursorImmediate(geo);this.requestDraw()}return 1}
  const g1=this.geometry(e.clientX,e.clientY,st.lane,rect);
  const s=this.session,doc=this.ed.doc;
  if(s&&doc&&(s.a>0||s.b<doc.frames)){
   const pad=this.size*g1.framesPerPx+P().N/2;
   if((s.a>0&&g1.frame-pad<s.a)||(s.b<doc.frames&&g1.frame+pad>s.b))st.clippedEdge=true;
  }
  let used=1;
  /* Whole-patch evaluators depend only on the final pointer coordinates relative to st.start — evaluate ONCE instead of up to 64× per move. */
  if(st.lift||st.star||st.lasso){
   this.dab(g1,g1.uRaw-st.last.uRaw,(g1.frameRaw??g1.frame)-(st.last.frameRaw??st.last.frame));
  }else{
   const cap=Math.max(1,maxSteps|0);
   const dx=e.clientX-st.last.x,dy=e.clientY-st.last.y,dist=Math.hypot(dx,dy),steps=Math.max(1,Math.min(cap,Math.ceil(dist/Math.max(2,this.size*.25))));
   used=steps;
   const dU=(g1.uRaw-st.last.uRaw)/steps,dF=((g1.frameRaw??g1.frame)-(st.last.frameRaw??st.last.frame))/steps;
   for(let i=1;i<steps;i++){const t=i/steps;this.dab(this.geometry(st.last.x+dx*t,st.last.y+dy*t,st.lane,rect),dU,dF)}
   this.dab(g1,dU,dF);
  }
  st.last={x:e.clientX,y:e.clientY,u:g1.u,uRaw:g1.uRaw,frame:g1.frame,frameRaw:g1.frameRaw};this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};if(!deferVisual){this.updateCursorImmediate(geo);this.requestDraw()}
  return used;
 }
 /** a pen: its pressure scales the strength of every imprint (0.15 … 1), its tilt turns a flat tip (tiltX/tiltY → angle) */
 penInput(e){const st=this.stroke;if(!st)return;if(e.pointerType==='pen'&&this.penPressure){st.pressure=clamp(Number(e.pressure)||0,.15,1);if((e.tiltX||e.tiltY)&&this.roundness<.98)st.tilt=Math.atan2(e.tiltY||0,e.tiltX||0)*180/Math.PI}else{st.pressure=1;st.tilt=null}}
 /** session column / row of a pointer position and the brush radii in columns / rows;
     when laneLocked (Space lock or active stroke), use unclamped uRaw & frameRaw so only the peeking crescent paints into the locked lane */
 brushAt(g){
  const s=this.session,core=P(),R=core.ROWS,uPos=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,fPos=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame;
  return {col:(fPos-(s.lay.first+core.N/2))/core.HOP,row:uPos*(R-1),rc:Math.max(.5,this.size*g.framesPerPx/core.HOP),rr:Math.max(.5,this.size*g.uPerPx*(R-1))};
 }
 /** Strength at distance d: full hard core, then the chosen profile. */
 tipKern(d){
  if(d>=1)return 0;
  const inner=this.profile==='hard'?0:Math.min(.98,this.hardness),t=d<=inner?0:(d-inner)/(1-inner);
  if(this.profile==='custom')return clamp(customTipWeight(t,this.curve),0,1);
  return clamp((PROFILE_FN[this.profile]||PROFILE_FN.smooth)(t),0,1);
 }
 /** The tip measures distance in screen coordinates so the same shape works at any zoom. */
 tipFn(g,col,row){
  const core=P(),pxC=core.HOP/g.framesPerPx,pxR=1/((core.ROWS-1)*g.uPerPx);
  const angle=(this.stroke?.tilt??this.angle)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const rx=this.size,ry=Math.max(1,this.size*this.roundness);
  const hard=this.profile==='hard',inner=hard?0:Math.min(.98,this.hardness),fade=1-inner;
  const curve=this.curve;
  const profile=this.profile==='custom'?t=>customTipWeight(t,curve):PROFILE_FN[this.profile]||PROFILE_FN.smooth;
  const centre=clamp(profile(0),0,1);
  // A margin around each threshold keeps Math.hypot's rounding at the rim and core boundary.
  const roundingMargin=8*Number.EPSILON;
  const coreLimit=(hard?1:inner*inner)-roundingMargin,outerLimit=1+roundingMargin;
  return (c,r)=>{
   const x=(c-col)*pxC,y=-(r-row)*pxR;
   const u=(x*cos+y*sin)/rx,v=(-x*sin+y*cos)/ry;
   const distanceSquared=u*u+v*v;
   if(distanceSquared>outerLimit)return 0;
   if(distanceSquared<coreLimit)return centre;
   const distance=Math.hypot(u,v);
   if(distance>=1)return 0;
   return clamp(profile(distance<=inner?0:(distance-inner)/fade),0,1);
  };
 }
 tipFlow(tool){return AIR_TOOLS.has(tool)?Math.min(1,this.flow*(this.flowScale||1)):1}
 saveCol(c){const s=this.session,st=this.stroke,R=P().ROWS,o=c*R,v={};for(const n of Object.keys(s.fields))v[n]=s.fields[n].map(f=>f.slice(o,o+R));st.base.set(c,v);st.weight.set(c,new Float32Array(R))}
 /** visits the cells of a box; weight(c, r) → 0…1. Paint tools keep the strongest weight the stroke has given a cell (overlapping dabs do
     not pile up, a stroke is like one coat of paint); apply(i, r, ch, base, w, c) writes the fields from the column's state before the stroke */
 cells(c0,c1,r0,r1,weight,apply,keepMax=true,flow=1){
  const s=this.session,st=this.stroke,R=P().ROWS,M=s.lay.frames,f=this.fv();
  const rLo=this._spaceHeld&&f.lo>1e-4?Math.floor(f.lo*(R-1)):0;
  const rHi=this._spaceHeld&&f.hi<1-1e-4?Math.ceil(f.hi*(R-1)):(R-1);
  c0=Math.max(0,Math.floor(c0));c1=Math.min(M-1,Math.ceil(c1));r0=Math.max(rLo,Math.floor(r0));r1=Math.min(rHi,Math.ceil(r1));if(c0>c1||r0>r1)return false;
  let hit=false,hr0=R,hr1=-1,hc0=M,hc1=-1;const rm=st.id>=0&&st.tool&&RHYTHM_TOOLS.has(st.tool)?this.rhythmCols():null,pr=st.id>=0?(st.pressure??1):1;/* only real brush strokes, not programmatic ones (Alt-capture cut, partial edits) */
  for(let c=c0;c<=c1;c++){
   // Look up undo and flow data once per touched column. Empty columns never allocate.
   let base,wc;
   for(let r=r0;r<=r1;r++){
    let w=weight(c,r);if(!(w>0))continue;if(rm){w*=rm[c];if(!(w>0))continue}if(pr!==1)w*=pr;
    if(!base){
     base=st.base.get(c);
     if(!base){this.saveCol(c);base=st.base.get(c)}
     if(keepMax)wc=st.weight.get(c);
    }
    let ww=w;
    if(keepMax){if(flow<1){ww=Math.min(1,wc[r]+w*flow);if(ww<=wc[r]+1e-6)continue}else if(w<=wc[r])continue;wc[r]=ww}
    const i=c*R+r;
    for(const ch of st.chans)apply(i,r,ch,base,ww,c);
    hit=true;if(r<hr0)hr0=r;if(r>hr1)hr1=r;if(c<hc0)hc0=c;if(c>hc1)hc1=c;
   }
  }
  if(hit){
   const b=st.box;b.c0=Math.min(b.c0,hc0);b.c1=Math.max(b.c1,hc1);b.r0=Math.min(b.r0,hr0);b.r1=Math.max(b.r1,hr1);
   if(s.liveDirty){s.liveDirty.c0=Math.min(s.liveDirty.c0,hc0);s.liveDirty.c1=Math.max(s.liveDirty.c1,hc1)}
   else s.liveDirty={c0:hc0,c1:hc1};
   this.markCompDirty(s,hc0,hc1);
   s.version++;
   if(this.stroke){
    const vd=s.visDirty;
    if(vd){vd.c0=Math.min(vd.c0,hc0);vd.c1=Math.max(vd.c1,hc1);vd.r0=Math.min(vd.r0,hr0);vd.r1=Math.max(vd.r1,hr1)}
    else s.visDirty={c0:hc0,c1:hc1,r0:hr0,r1:hr1};
    this.requestDraw();
   }else this.updateVis(hc0,hc1,hr0,hr1);
  }
  return hit;
 }
 /** writes for the paint tools: energy, cut, boost, the optional fields — all from the column's state before the stroke (base) */
 writer(tool,alt,grainOf){
  const F=this.session.fields,I=this.intensity,amp=Math.pow(10,-24*(1-I)/20),sgn=alt?-1:1;
  const cut=(i,r,ch,b,w)=>{const k=Math.max(0,1-I*w);F.gain[ch][i]=b.gain[ch][r]*k;if(F.add&&b.add)F.add[ch][i]=b.add[ch][r]*k};
  if((ADD_TOOLS.has(tool)||tool==='brush'&&this.brushMode==='paint')&&alt)return cut;
  if(ADD_TOOLS.has(tool)||tool==='brush'&&this.brushMode==='paint')return (i,r,ch,b,w,c)=>{
   const prevAdd=b.add[ch][r],addNow=amp*w;
   F.add[ch][i]=prevAdd+addNow;
   const g=grainOf?grainOf(c,r):this.tone,g0=b.grain[ch][r];
   F.grain[ch][i]=prevAdd<=1e-6?g:(g0*prevAdd+g*addNow)/(prevAdd+addNow);
  };
  if(tool==='brush')return (i,r,ch,b,w)=>{F.gain[ch][i]=b.gain[ch][r]*Math.pow(10,sgn*24*I*w/20)};
  if(tool==='formant')return (i,r,ch,b,w)=>{F.gain[ch][i]=b.gain[ch][r]*Math.pow(10,sgn*15*I*w/20)};
  if(tool==='eraser'&&this.eraserMode==='restore'){const defs=P().FIELD_DEFAULTS;return (i,r,ch,b,w)=>{const k=I*w;for(const n of Object.keys(F)){const d=defs[n]||0,v=b[n]?.[ch]?.[r];if(v!=null)F[n][ch][i]=v+(d-v)*k}}}
  if(tool==='eraser')return cut;
  if(tool==='phase'){const d=this.phaseMode==='robot'?-1:1;return alt?(i,r,ch,b,w)=>{F.phase[ch][i]=b.phase[ch][r]*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F.phase[ch][i]=clamp(b.phase[ch][r]+d*I*w,-1,1)}}
  if(tool==='donor'){if(!this.donorSlot)return null;const n='dn:'+this.donorSlot+':'+this.donorMode;return alt?(i,r,ch,b,w)=>{F[n][ch][i]=(b[n]?.[ch]?.[r]||0)*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F[n][ch][i]=clamp((b[n]?.[ch]?.[r]||0)+I*w,0,1)}}
  if(tool==='fx'){const n='fx:'+this.fxType;return alt?(i,r,ch,b,w)=>{F[n][ch][i]=(b[n]?.[ch]?.[r]||0)*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F[n][ch][i]=clamp((b[n]?.[ch]?.[r]||0)+I*w,0,1)}}
  if(tool==='clone'&&this.cloneMix==='warp'){const off=this.stroke?.off;if(!off)return null;const M=this.session.lay.frames,dx=clamp(off.frame/P().HOP,-Math.max(400,M),Math.max(400,M)),du=clamp(off.u,-.5,.5);
   /* Warp (the original clone, unchanged): the warp reads the content at (m − dx, u − dy): the source, shifted by the offset. At a soft
      brush edge the offset is blended with what was there, so the reading point slides between brush and source — the copy bulges in. */
   return (i,r,ch,b,w)=>{F.dx[ch][i]=b.dx[ch][r]+(dx-b.dx[ch][r])*w;F.dy[ch][i]=b.dy[ch][r]+(du-b.dy[ch][r])*w}}
  if(tool==='clone'){const off=this.stroke?.off;if(!off)return null;const M=this.session.lay.frames,dx=clamp(off.frame/P().HOP,-M,M),du=clamp(off.u,-1,1),layer=this.cloneMix==='layer';
   /* CLONE-02 Replace / Layer: the copy is an ADDED layer (lx / ly = where it reads, lg = its weight). Replace fades the original out by
      the same weight (lv), so a soft brush edge crossfades source and original (no bulge, unlike Warp). Layer keeps the original
      (doubling). A stronger earlier copy in a cell stays. */
   return (i,r,ch,b,w)=>{const k=clamp(w*(layer?I:1),0,1);if(k<b.lg[ch][r])return;F.lg[ch][i]=k;F.lx[ch][i]=dx;F.ly[ch][i]=du;if(!layer)F.lv[ch][i]=Math.max(b.lv[ch][r],k)}}
  if(tool==='freeze')return alt?(i,r,ch,b,w)=>{F.freeze[ch][i]=b.freeze[ch][r]*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F.freeze[ch][i]=clamp(b.freeze[ch][r]+I*w,0,1)};
  if(tool==='blur'||tool==='dodge'||tool==='threshold'||tool==='width'){const n=FIELD_OF[tool];return (i,r,ch,b,w)=>{F[n][ch][i]=clamp(b[n][ch][r]+sgn*I*w,-1,1)}}
  if(tool==='smear')return alt?(i,r,ch,b,w)=>{F.smear[ch][i]=b.smear[ch][r]*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F.smear[ch][i]=clamp(b.smear[ch][r]+I*w,0,1)};
  return null;
 }
 /** one brush imprint; dU / dF = pointer motion since the last imprint (log-axis units / frames) for Push */
 dab(g,dU,dF){
  const s=this.session,st=this.stroke;if(!s||!st)return;
  const core=P(),R=core.ROWS,HOP=core.HOP,tool=st.tool,alt=st.alt,I=this.intensity,inner=Math.min(.98,this.hardness);
  const {col,row,rc,rr}=this.brushAt(g);
  const ellipse=(cc,rw,rcx,rrx,hard=inner,a=1)=>(c,r)=>a*kern(Math.hypot((c-cc)/rcx,(r-rw)/rrx),hard);
  if(tool==='morph'){st.g=g;return this.morphDab(col,row,rc,rr,inner,dU,dF)}
  if(tool==='clone'&&st.lasso)return this.cloneLassoDab(g);
  if(tool==='harmonic'){
   /* fundamental at the pointer, overtones at their OWN pitches (n · f0), each a thin line the core turns into a clean phase-coherent sine */
   const sr=s.sr,uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,f0=core.uToHz(uEff,sr),ratio=1-.8*this.rolloff,rrh=2.4,rch=Math.max(1,rc*.6),put=this.writer(tool,alt,()=>.98);
   if(Number.isFinite(f0)&&f0>1){
    for(let h=1;h<=Math.round(this.partials);h++){const u=core.hzToU(f0*h,sr);if(u<0)continue;if(u>1)break;const rw=u*(R-1),a=Math.pow(ratio,h-1);
     this.cells(col-rch,col+rch,rw-rrh,rw+rrh,ellipse(col,rw,rch,rrh,.35,a),put)}
   }
   return;
  }
  if(tool==='spray'){
   /* a burst of grains with random level and grain inside the brush; held still it keeps spraying (timed) */
   const n=Math.round(2+this.density*14),grain=new Map(),put=this.writer(tool,alt,(c,r)=>grain.get(c*R+r)??.5);
   for(let k=0;k<n;k++){const a=Math.random()*TAU,d=Math.sqrt(Math.random()),cc=col+Math.cos(a)*rc*d,rw=row+Math.sin(a)*rr*d,dc=Math.max(.7,rc*.09),dr=Math.max(1.4,rr*.09),lvl=.35+.65*Math.random(),gr=.15+.7*Math.random();
    this.cells(cc-dc,cc+dc,rw-dr,rw+dr,(c,r)=>{const w=lvl*kern(Math.hypot((c-cc)/dc,(r-rw)/dr),.3);if(w>0)grain.set(c*R+r,gr);return w},put)}
   return;
  }
  if(tool==='timbre'){
   /* the source's dual-layer spectral timbre laid along the stroke: harmonic partials (phase-coherent sine
      tracks, grain ~0.985) PLUS frequency-shaped breath/air residual (decorrelated grain ~0.06 when present) */
   const src=this.timbreSource();if(!src)return;
   const uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u;
   const uStart=g.laneLocked&&Number.isFinite(st.start.uRaw)?st.start.uRaw:st.start.u;
   const rp=(st.shift?uStart:uEff)*(R-1),q=src.rpsr,P0=src.prof,B0=src.breathProf,H=P0.length;
   const at=(arr,y)=>{if(!arr||y<0||y>H-1)return 0;const y0=Math.floor(y),f=y-y0;return arr[y0]*(1-f)+(y0+1<H?arr[y0+1]:0)*f};
   const grainAt=(_c,r)=>{
    if(!B0)return src.grain;
    const y=src.refY-(r-rp)/q,tv=at(P0,y),bv=at(B0,y);
    if(tv<=1e-5&&bv>0)return .06;
    if(bv<=1e-5)return src.grain;
    return (tv*src.grain+bv*.06)/(tv+bv);
   };
   this.cells(col-rc,col+rc,rp+(src.refY-(H-1))*q,rp+src.refY*q,(c,r)=>{
    const t=this.tipKern(Math.abs(c-col)/rc);if(!t)return 0;
    const y=src.refY-(r-rp)/q,tv=at(P0,y),bv=B0?at(B0,y):0;
    return t*(tv+bv*(1-Math.min(1,tv*1.6)));
   },this.writer(tool,alt,grainAt),true,this.tipFlow(tool));
   return;
  }
  if(tool==='formant'){
   /* the vowel's formant envelope over the whole column (a vowel is a spectral shape), faded in time with the brush */
   const sr=s.sr,L=Math.log(core.maxHz(sr)/core.MIN_HZ),sig=.2*Math.LN2/L*(R-1),fs=VOWELS[this.vowel].map(([hz,lv])=>[core.hzToU(hz,sr)*(R-1),lv]);
   this.cells(col-rc,col+rc,0,R-1,(c,r)=>{const t=this.tipKern(Math.abs(c-col)/rc);if(!t)return 0;let e=0;for(const [fr,lv] of fs){const d=(r-fr)/sig;e=Math.max(e,lv*Math.exp(-d*d))}return t*e},this.writer(tool,alt),true,this.tipFlow(tool));
   return;
  }
  if(tool==='clone'&&this.cloneMode==='clone'&&this.cloneAlign==='pinned')st.off=this.cloneOffset(g,'dab',alt);/* Pinned: every imprint reads around the source point */
  const put=this.writer(tool,alt);if(!put)return;
  const tip=this.tipFn(g,col,row),flow=this.tipFlow(tool);
  if(tool==='noise'){const keep=this.tone;this.tone=0;this.cells(col-rc,col+rc,row-rr,row+rr,tip,put,true,flow);this.tone=keep;return}
  this.cells(col-rc,col+rc,row-rr,row+rr,tip,put,true,flow);
 }
 morphDab(col,row,rc,rr,inner,dU,dF){
  const st=this.stroke,F=this.session.fields,R=P().ROWS,HOP=P().HOP,I=this.intensity,alt=st.alt;
  if(st.pinPaint){
   this.cells(col-rc,col+rc,row-rr,row+rr,this.tipFn(st.g,col,row),(i,r,ch,base,w)=>{
    const PF=F.pin[ch];
    PF[i]=alt?Math.max(0,PF[i]*(1-w*I)):Math.min(1,Math.max(PF[i],w*I));
   },false);
   return;
  }
  if(st.liftAborted)return;
  if(st.lift)return this.liftDab(col,row,rc,rr);
  if(st.star)return this.starDab(col,row);
  let mode=this.morphMode;if(alt&&mode==='expand')mode='pinch';else if(alt&&mode==='pinch')mode='expand';
  const sgn=alt&&mode==='shear'?-1:1;
  const ax=st.shift?'vert':(this.morphAxis||'free'),allowY=ax!=='horiz',allowX=ax!=='vert';
  this.cells(col-rc,col+rc,row-rr,row+rr,this.tipFn(this.stroke.g,col,row),(i,r,ch,base,w,c)=>{
   const DY=F.dy[ch],DX=F.dx[ch],y0=base.dy[ch][r],x0=base.dx[ch][r];
   /* the field is BACKWARD (content at u − dy appears at u): adding the pointer motion makes the content follow the pointer */
   /* follow like the Gemini gesture: 85 % of the drag in frequency, 65 % in time at full intensity */
   if(mode==='push'){if(allowY)DY[i]=clamp(DY[i]+dU*w*I*.85*1.2,-.5,.5);if(allowX)DX[i]=clamp(DX[i]+dF/HOP*w*I*.65*1.2,-400,400)}
   /* Expand / Pinch / Shear approach a TARGET (relative to the stroke's start) a little more with every imprint, so holding or sweeping
      makes them stronger but they can never overshoot: a spread factor ≥ 1 would fold the spectrum over and read silence. Expand at full
      intensity spreads partials ~3× apart around the brush centre (upper ones up, lower ones down) — opposing motion, not a pitch shift. */
   else if(mode==='expand'||mode==='pinch'){
    if(ax==='horiz'){const T=(mode==='expand'?1:-1)*.6*I*(c-col),cur=DX[i]-x0;DX[i]=clamp(x0+cur+.08*w*(T*w-cur),-400,400)}
    else{const T=(mode==='expand'?1:-1)*.7*I*(r-row)/(R-1),cur=DY[i]-y0;DY[i]=clamp(y0+cur+.08*w*(T*w-cur),-.5,.5)}
   }
   else if(mode==='shear'){
    if(ax==='horiz'){const T=sgn*.6*I*((r-row)/Math.max(1,rr))*rc,cur=DX[i]-x0;DX[i]=clamp(x0+cur+.08*w*(T*w-cur),-400,400)}
    else{const T=sgn*.6*I*((c-col)/rc)*(rr/(R-1)),cur=DY[i]-y0;DY[i]=clamp(y0+cur+.08*w*(T*w-cur),-.5,.5)}
   }
   else if(mode==='relax'){const k=1-Math.min(1,.12*I*w);if(allowY)DY[i]*=k;if(allowX)DX[i]*=k;for(const [,,lgN] of P().LIFT_SLOTS)if(F[lgN])F[lgN][ch][i]*=k;if(F.lv)F.lv[ch][i]*=k;if(F.pin)F.pin[ch][i]*=k}
  },false);
 }
 /** Picks an unoccupied lift layer slot (0..3) over [c0..c1, r0..r1] so crossing Space-Lift strokes never overwrite each other. */
 pickLiftSlot(c0,c1,r0,r1,excludeIdx=-1){
  const s=this.session,core=P(),R=core.ROWS,F=s.fields,slots=core.LIFT_SLOTS,chans=this.stroke?.chans||[0];
  let bestIdx=-1,bestPeak=Infinity;
  for(let si=0;si<slots.length;si++){
   if(si===excludeIdx)continue;
   const lgArr=F[slots[si][2]];
   if(!lgArr){bestIdx=si;bestPeak=0;break}
   let peak=0;
   const stepC=Math.max(1,Math.floor((c1-c0)/24)),stepR=Math.max(1,Math.floor((r1-r0)/24));
   for(let c=c0;c<=c1&&peak<.02;c+=stepC)for(let r=r0;r<=r1&&peak<.02;r+=stepR)for(const ch of chans){const v=lgArr[ch][c*R+r];if(v>peak)peak=v}
   if(peak<.02){bestIdx=si;bestPeak=peak;break}
   if(peak<bestPeak){bestPeak=peak;bestIdx=si}
  }
  const chosen=bestIdx>=0?bestIdx:(excludeIdx===0?1:0);
  const slot=slots[chosen];
  this.ensureFields([...slot,'lv']);
  return {idx:chosen,lx:slot[0],ly:slot[1],lg:slot[2]};
 }
 /** SPACE-LIFT (Morph with Space held): the inside of the brush is lifted off and carried, the outside stays frozen. The lifted patch is
     an ADDED Phase-Warp layer (lx / ly = backward displacement, lg = its weight, in target cells) — it slides OVER the frozen spectrum
     instead of pushing or replacing it; the place it came from is vacated in the background (lv), unless Alt is held at the start (copy).
     Multiple crossing strokes automatically use independent slots (0..3) so lifted bands pass cleanly over and through each other. */
 /** MORPH-STAR-01/02 · Radial / Tempo star: normal drag warps the continuous field; holding Space engages either X-Split (2 independent
     crossing layers above & below the click pitch) or Band-Lift (only the brush band floats over the untouched background). */
 starBegin(g,spaceHeld=false,copy=false){
  const st=this.stroke,s=this.session;if(!st||!s)return false;
  const core=P(),R=core.ROWS,M=s.lay.frames,F=s.fields,{col,row,rc,rr}=this.brushAt(g);
  const rc1=Math.max(1,rc),rr1=Math.max(1,rr),inner=Math.min(.98,this.hardness);
  if(!spaceHeld){
   st.star={mode:this.morphMode,space:false,col,row,rc:rc1,rr:rr1,inner,prev:null,key:''};
   if(!this['_starHint_'+this.morphMode]){this['_starHint_'+this.morphMode]=true;
    this.notice(this.morphMode==='radial'?'Radial star: drag up = highs up and lows down from this pitch (down = they close in) · Hold Space: cross-layer X-Split / Band Lift.':'Tempo star: drag right = the band under the brush slows down around here, left = it speeds up · Hold Space: cross-layer X-Split / Band Lift.',4200)}
   return true;
  }
  const sMode=this.starSpaceMode||'xsplit',W=this.morphMode==='tempo'?2*rc1:rc1;
  const c0=Math.max(0,Math.floor(col-W)),c1=Math.min(M-1,Math.ceil(col+W));
  const r0=sMode==='xsplit'?0:Math.max(0,Math.floor(row-rr1)),r1=sMode==='xsplit'?R-1:Math.min(R-1,Math.ceil(row+rr1));
  if(c0>c1||r0>r1)return false;
  const slotA=this.pickLiftSlot(c0,c1,r0,r1,-1);
  const slotB=sMode==='xsplit'?this.pickLiftSlot(c0,c1,r0,r1,slotA.idx):null;
  /* Vacate lifted region from background (weighted by column/band mask so edges stay seamlessly attached) unless Alt = copy */
  if(!copy){
   const vacSel=(c,r)=>{
    if(sMode==='xsplit')return this.morphMode==='tempo'?1:kern(Math.abs(c-col)/rc1,inner);
    const wr=this.tipKern(Math.abs(r-row)/rr1);
    return this.morphMode==='tempo'?wr:wr*kern(Math.abs(c-col)/rc1,inner);
   };
   for(let c=c0;c<=c1;c++){
    if(!st.base.has(c))this.saveCol(c);
    const b=st.base.get(c);
    for(let r=r0;r<=r1;r++){const t=vacSel(c,r);if(!(t>1e-4))continue;for(const ch of st.chans)F.lv[ch][c*R+r]=1-(1-b.lv[ch][r])*(1-t)}
   }
   this.liftDirty(c0,c1,r0,r1);
  }
  st.star={mode:this.morphMode,space:true,spaceMode:sMode,copy:!!copy,col,row,rc:rc1,rr:rr1,inner,c0,c1,r0,r1,slotA,slotB,prev:null,key:''};
  if(!this._starSpaceHinted){this._starSpaceHinted=true;
   this.notice(sMode==='xsplit'?'Chaos-Stern + Space (X-Split): highs & lows split into 2 independent layers — drag down to cross them right through each other!':'Chaos-Stern + Space (Band): only the band under the brush floats & morphs over the untouched background.',4200)}
  return true;
 }
 /** the warp of a star for its current drag: per column c (and row r) the displacement to ADD to the state before the stroke */
 starShape(S,dc,dr,R){
  const I=this.intensity,M=this.session.lay.frames;
  if(S.mode==='radial'){
   /* spread factors above / below the pivot (log frequency): a drag of a quarter of the axis ≈ e-fold at full intensity */
   const a=clamp(4*I*dr/(R-1),-1.2,1.2),bal=clamp(dc/(2*S.rc),-.9,.9),aU=a*(1+bal),aL=a*(1-bal),up=S.row/(R-1);
   const kU=1-Math.exp(-aU),kL=1-Math.exp(-aL),c0=Math.max(0,Math.floor(S.col-S.rc)),c1=Math.min(M-1,Math.ceil(S.col+S.rc));
   return {c0,c1,r0:0,r1:R-1,field:'dy',key:aU.toFixed(4)+'|'+aL.toFixed(4),
    at:(c,r)=>{const wt=kern(Math.abs(c-S.col)/S.rc,S.inner);if(!wt)return 0;const u=r/(R-1);return wt*(u-up)*(u>up?kU:kL)}};
  }
  /* tempo: around the pivot the band runs at 1/s for W1 columns each side, then a compensating ramp brings it back onto its own time
     at W = 2 brush radii — the time map stays monotone (no frame read twice backwards) and outside the window nothing changes */
  const sF=Math.exp(clamp(1.1*I*dc/S.rc,-1.1,1.1)),W=2*S.rc,W1=sF>=1?W/2:sF*W/2,outer=(W-W1/sF)/(W-W1);
  const T=d=>{const x=Math.abs(d),t=x<=W1?x/sF:W1/sF+(x-W1)*outer;return d<0?-t:t};
  const c0=Math.max(0,Math.floor(S.col-W)),c1=Math.min(M-1,Math.ceil(S.col+W)),r0=Math.max(0,Math.floor(S.row-S.rr)),r1=Math.min(R-1,Math.ceil(S.row+S.rr));
  return {c0,c1,r0,r1,field:'dx',key:sF.toFixed(4),
   at:(c,r)=>{const wr=kern(Math.abs(r-S.row)/S.rr,S.inner);if(!wr)return 0;const d=c-S.col;if(Math.abs(d)>=W)return 0;return wr*(d-T(d))}};
 }
 starDab(col,row){
  const st=this.stroke,S=st.star,s=this.session;if(!S||!s)return;
  const R=P().ROWS,M=s.lay.frames,F=s.fields,dc=col-S.col,dr=row-S.row,I=this.intensity;
  if(S.space){
   /* Space-Hold Chaos-Stern: writes into independent crossing lift layer(s) */
   const key=dc.toFixed(2)+'|'+dr.toFixed(2);if(key===S.key)return;S.key=key;
   const slots=S.slotB?[S.slotA,S.slotB]:[S.slotA];
   const P0=S.prev;
   if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b)continue;const o=c*R;for(const sl of slots){if(!b[sl.lx]||!b[sl.ly]||!b[sl.lg])continue;for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++){F[sl.lx][ch][o+r]=b[sl.lx][ch][r];F[sl.ly][ch][o+r]=b[sl.ly][ch][r];F[sl.lg][ch][o+r]=b[sl.lg][ch][r]}}}
   const smooth=(x,a,b)=>{const u=clamp((x-a)/Math.max(1e-6,b-a),0,1);return u*u*(3-2*u)};
   const c0=S.c0,c1=S.c1;let r0=0,r1=R-1;
   if(S.mode==='radial'){
    const a=clamp(2.4*I*dr/(R-1),-.45,.45),bal=clamp(dc/(2*S.rc),-.9,.9);
    const shU=a*(1+bal),shL=-a*(1-bal);
    if(S.spaceMode==='xsplit'&&S.slotB){
     /* Upper half (slotA) & Lower half (slotB) cross straight through each other when dragged down (a < 0)! */
     for(let c=c0;c<=c1;c++){
      const wt=kern(Math.abs(c-S.col)/S.rc,S.inner);if(!(wt>1e-4))continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dyU=clamp(wt*shU,-.5,.5),dyL=clamp(wt*shL,-.5,.5);
      for(let r=0;r<R;r++){
       const rsU=r-dyU*(R-1),wU=wt*smooth(rsU,S.row-6,S.row+6);
       if(wU>1e-4&&rsU>=0&&rsU<R)for(const ch of st.chans){const wv=wU*Math.max(0,b.gain[ch][Math.round(rsU)]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.ly][ch][o+r]=dyU;F[S.slotA.lx][ch][o+r]=0}}
       const rsL=r-dyL*(R-1),wL=wt*(1-smooth(rsL,S.row-6,S.row+6));
       if(wL>1e-4&&rsL>=0&&rsL<R)for(const ch of st.chans){const wv=wL*Math.max(0,b.gain[ch][Math.round(rsL)]);if(wv>=b[S.slotB.lg][ch][r]){F[S.slotB.lg][ch][o+r]=wv;F[S.slotB.ly][ch][o+r]=dyL;F[S.slotB.lx][ch][o+r]=0}}
      }
     }
    }else{
     /* Band-Lift Radial: lifts only the brush band into slotA and shifts/spreads it over the untouched background */
     const sh=clamp(2.2*I*dr/(R-1),-.45,.45);
     for(let c=c0;c<=c1;c++){
      const wt=kern(Math.abs(c-S.col)/S.rc,S.inner);if(!(wt>1e-4))continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dy=clamp(wt*sh,-.5,.5);
      for(let r=0;r<R;r++){
       const rs=r-dy*(R-1);if(rs<S.r0-1||rs>S.r1+1)continue;
       const wB=wt*this.tipKern(Math.abs(rs-S.row)/S.rr);if(!(wB>1e-4))continue;
       const rIdx=clamp(Math.round(rs),0,R-1);
       for(const ch of st.chans){const wv=wB*Math.max(0,b.gain[ch][rIdx]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.ly][ch][o+r]=dy;F[S.slotA.lx][ch][o+r]=0}}
      }
     }
    }
   }else{
    /* Tempo Star + Space: monotone time map on lifted layer(s) — X-Split runs counter-tempo highs vs lows, Band stretches only the lifted band */
    const sF=Math.exp(clamp(1.1*I*dc/S.rc,-1.1,1.1)),W=2*S.rc;
    const mkT=sf=>{const W1=sf>=1?W/2:sf*W/2,outer=(W-W1/sf)/Math.max(1e-6,W-W1);return d=>{const x=Math.abs(d),t=x<=W1?x/sf:W1/sf+(x-W1)*outer;return d<0?-t:t}};
    const TU=mkT(sF),TL=mkT(1/sF);
    if(S.spaceMode==='xsplit'&&S.slotB){
     for(let c=c0;c<=c1;c++){
      const d=c-S.col;if(Math.abs(d)>=W)continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dxU=clamp(d-TU(d),-400,400),dxL=clamp(d-TL(d),-400,400);
      for(let r=0;r<R;r++){
       const wU=smooth(r,S.row-6,S.row+6),wL=1-wU;
       if(wU>1e-4)for(const ch of st.chans){const wv=wU*Math.max(0,b.gain[ch][r]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.lx][ch][o+r]=dxU;F[S.slotA.ly][ch][o+r]=0}}
       if(wL>1e-4)for(const ch of st.chans){const wv=wL*Math.max(0,b.gain[ch][r]);if(wv>=b[S.slotB.lg][ch][r]){F[S.slotB.lg][ch][o+r]=wv;F[S.slotB.lx][ch][o+r]=dxL;F[S.slotB.ly][ch][o+r]=0}}
      }
     }
    }else{
     r0=S.r0;r1=S.r1;
     for(let c=c0;c<=c1;c++){
      const d=c-S.col;if(Math.abs(d)>=W)continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dxB=clamp(d-TU(d),-400,400);
      for(let r=r0;r<=r1;r++){
       const wB=this.tipKern(Math.abs(r-S.row)/S.rr);if(!(wB>1e-4))continue;
       for(const ch of st.chans){const wv=wB*Math.max(0,b.gain[ch][r]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.lx][ch][o+r]=dxB;F[S.slotA.ly][ch][o+r]=0}}
      }
     }
    }
   }
   S.prev={c0,c1,r0,r1};
   this.liftDirty(c0,c1,r0,r1);
   return;
  }
  const sh=this.starShape(S,dc,dr,R);
  if(sh.key===S.key)return;S.key=sh.key;
  const P0=S.prev,lim=sh.field==='dy'?.5:400;
  /* 1. the previous shape falls back to the state before the stroke */
  if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b)continue;const o=c*R;for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++)F[P0.field][ch][o+r]=b[P0.field][ch][r]}
  /* 2. the new one on top of it */
  for(let c=sh.c0;c<=sh.c1;c++){let any=false;for(let r=sh.r0;r<=sh.r1;r++){const v=sh.at(c,r);if(!v)continue;if(!any){any=true;if(!st.base.has(c))this.saveCol(c)}
    const b=st.base.get(c),o=c*R;for(const ch of st.chans)F[sh.field][ch][o+r]=clamp(b[sh.field][ch][r]+v,-lim,lim)}}
  const d0=P0?Math.min(P0.c0,sh.c0):sh.c0,d1=P0?Math.max(P0.c1,sh.c1):sh.c1,e0=P0?Math.min(P0.r0,sh.r0):sh.r0,e1=P0?Math.max(P0.r1,sh.r1):sh.r1;
  S.prev={c0:sh.c0,c1:sh.c1,r0:sh.r0,r1:sh.r1,field:sh.field};
  this.liftDirty(d0,d1,e0,e1);
 }
 liftBegin(g,copy){
  const st=this.stroke,s=this.session;if(!st||!s)return false;
  const core=P(),R=core.ROWS,M=s.lay.frames,F=s.fields,{col,row,rc}=this.brushAt(g),rr=Math.max(.5,this.brushAt(g).rr*Math.max(.1,this.roundness));/* a flat tip (Roundness) grabs one line and still pulls it long */
  const c0=Math.max(0,Math.floor(col-rc)),c1=Math.min(M-1,Math.ceil(col+rc)),r0=Math.max(0,Math.floor(row-rr)),r1=Math.min(R-1,Math.ceil(row+rr));
  if(c0>c1||r0>r1)return false;
  const slot=this.pickLiftSlot(c0,c1,r0,r1,-1);
  const w=c1-c0+1,h=r1-r0+1,mask=st.chans.map(()=>new Float32Array(w*h));
  /* MORPH-LIFT-02: the brush SELECTS in frequency (its profile across the rows picks the line(s) to grab, soft by Hardness) and takes
     them out over its whole width in time — at full weight, so the line is moved as a whole (a rubber band) instead of splitting into a
     part that stays and a part that moves. The elastic map is the identity at the rim in time, so the full-weight box has no seam.
     The patch's weight = that × the background's own gain there (an erased spot stays erased when it is lifted). */
  const sel=r=>this.tipKern(Math.abs(r-row)/Math.max(.5,rr));
  for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){const t=sel(r);if(!(t>0))continue;st.chans.forEach((ch,k)=>{mask[k][(c-c0)*h+(r-r0)]=t*Math.max(0,F.gain[ch][c*R+r])})}
  st.lift={col,row,rc:Math.max(1,rc),rr:Math.max(.5,rr),c0,c1,r0,r1,w,h,mask,slot,copy:!!copy,sx:1,sy:1,kx:0,ky:0,t:performance.now(),prev:null,key:''};
  if(!copy){/* vacate the source in the background: lv = 1 − (1 − lv)(1 − sel) */
   for(let c=c0;c<=c1;c++){if(!st.base.has(c))this.saveCol(c);
    const b=st.base.get(c);for(let r=r0;r<=r1;r++){const t=sel(r);if(!(t>0))continue;for(const ch of st.chans)F.lv[ch][c*R+r]=1-(1-b.lv[ch][r])*(1-t)}}
   this.liftDirty(c0,c1,r0,r1);
  }
  if(!this._liftHinted){this._liftHinted=true;this.notice('Space-Morph (Layer '+(slot.idx+1)+'): pulled out like a rubber band over everything else — overlapping Space strokes cross cleanly on separate layers'+(copy?' (Alt: copy)':' · Alt: copy')+'.',3800)}
  return true;
 }
 liftDirty(c0,c1,r0,r1){
  const s=this.session,st=this.stroke,b=st.box;
  b.c0=Math.min(b.c0,c0);b.c1=Math.max(b.c1,c1);b.r0=Math.min(b.r0,r0);b.r1=Math.max(b.r1,r1);
  if(s.liveDirty){s.liveDirty.c0=Math.min(s.liveDirty.c0,c0);s.liveDirty.c1=Math.max(s.liveDirty.c1,c1)}else s.liveDirty={c0,c1};
  this.markCompDirty(s,c0,c1);
  const vd=s.visDirty;if(vd){vd.c0=Math.min(vd.c0,c0);vd.c1=Math.max(vd.c1,c1);vd.r0=Math.min(vd.r0,r0);vd.r1=Math.max(vd.r1,r1)}else s.visDirty={c0,c1,r0,r1};
  s.version++;this.requestDraw();
 }
 liftDab(col,row,rc,rr){
  const st=this.stroke,L=st.lift,s=this.session;if(!L||!s)return;
  const core=P(),R=core.ROWS,M=s.lay.frames,F=s.fields,I=this.intensity,ax=st.shift?'vert':(this.morphAxis||'free'),mode=this.morphMode;
  const sl=L.slot||{lx:'lx',ly:'ly',lg:'lg'};
  const now=performance.now(),dt=Math.min(.25,Math.max(0,(now-L.t)/1000));L.t=now;
  /* held modes act on the patch as a whole, with the time that really passed */
  if(mode==='expand'||mode==='pinch'){const f=Math.exp((mode==='expand'?1:-1)*1.1*I*dt);if(ax==='horiz')L.sx=clamp(L.sx*f,.25,4);else L.sy=clamp(L.sy*f,.25,4)}
  else if(mode==='shear'){if(ax==='horiz')L.kx=clamp(L.kx+.9*I*dt*(rc/Math.max(.5,rr)),-3*rc/Math.max(.5,rr),3*rc/Math.max(.5,rr));else L.ky=clamp(L.ky+.9*I*dt*(rr/Math.max(.5,rc)),-3*rr/Math.max(.5,rc),3*rr/Math.max(.5,rc))}
  const dc=ax==='vert'?0:col-L.col,dr=ax==='horiz'?0:row-L.row;
  const key=[dc.toFixed(3),dr.toFixed(3),L.sx.toFixed(4),L.sy.toFixed(4),L.kx.toFixed(4),L.ky.toFixed(4)].join('|');if(key===L.key)return;L.key=key;
  /* MORPH-LIFT-02 · ELASTIC: the lifted part is pulled out like a rubber band, not cut out and moved. Its ends stay attached at the rim
     of the brush (there the layer lies exactly on the vacated source, so the line never breaks), at the grab it follows the pointer. */
  const Rc=L.rc,a=L.col-Rc,bR=L.col+Rc,sx=L.sx,sy=L.sy,lCol=L.col,lRow=L.row,lKx=L.kx,lKy=L.ky,maxD=.85*Rc,maxH=.4*Rc,invSx=1/Math.max(1e-9,sx);
  const del=r=>clamp(dc+lKx*(r-lRow),-maxD,maxD),ct0=lCol+del(lRow);
  const tInv=(tc,r)=>{
   if(tc<=a||tc>=bR)return tc;
   const d=del(r),h=Math.min(maxH,.9*(Rc-Math.abs(d))*invSx),s1=lCol-h,t1_=lCol+d-sx*h,s2=lCol+h,t2_=lCol+d+sx*h;
   if(tc<=t1_)return a+(tc-a)*(s1-a)/Math.max(1e-9,t1_-a);
   if(tc<=t2_)return s1+(tc-t1_)*(s2-s1)/Math.max(1e-9,t2_-t1_);
   return s2+(tc-t2_)*(bR-s2)/Math.max(1e-9,bR-t2_);
  };
  /* the bend's curve IS the brush profile: Hardness = how long the pulled part stays flat at the top, the profile (smooth, linear, custom
     curve …) = the shape of its flanks — from the grab out to the rim, on each side */
  const phi=tc=>tc<=a||tc>=bR?0:this.tipKern(tc<ct0?(ct0-tc)/Math.max(1e-6,ct0-a):(tc-ct0)/Math.max(1e-6,bR-ct0));
  const t0=Math.max(0,Math.floor(a)-1),t1=Math.min(M-1,Math.ceil(bR)+1);
  let qa=Infinity,qb=-Infinity;for(const r of [L.r0,L.r1])for(const f of [0,1])for(const x of [a-ct0,bR-ct0]){const v=lRow+(r-lRow)*(1+(sy-1)*f)+f*(dr+lKy*x);if(v<qa)qa=v;if(v>qb)qb=v}
  const q0=Math.max(0,Math.floor(qa)-1),q1=Math.min(R-1,Math.ceil(qb)+1);
  /* 1. the previous shape of the layer falls back to the state before this stroke */
  const P0=L.prev;
  if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b||!b[sl.lx]||!b[sl.ly]||!b[sl.lg])continue;const o=c*R;for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++){F[sl.lx][ch][o+r]=b[sl.lx][ch][r];F[sl.ly][ch][o+r]=b[sl.ly][ch][r];F[sl.lg][ch][o+r]=b[sl.lg][ch][r]}}
  /* 2. the layer in its new shape: every target cell reads the mask where it came from (zero-alloc bilinear) */
  const {c0,r0,w,h,mask}=L,chans=st.chans,nCh=chans.length,fLg=F[sl.lg],fLx=F[sl.lx],fLy=F[sl.ly],invRm1=1/(R-1);
  let wrote=false;
  if(t0<=t1&&q0<=q1)for(let c=t0;c<=t1;c++){
   const f=phi(c),invS=1/(1+(sy-1)*f),lift=f*(dr+lKy*(c-ct0)),cOff=c*R;
   for(let r=q0;r<=q1;r++){
    const rs=lRow+(r-lRow-lift)*invS;if(rs<r0-1||rs>r0+h)continue;
    const cs=tInv(c,rs);if(cs<c0-1||cs>c0+w)continue;
    const mx=cs-c0,my=rs-r0,xi=Math.floor(mx),yi=Math.floor(my),fx=mx-xi,fy=my-yi,omx=1-fx,omy=1-fy;
    const k00=omx*omy,k10=fx*omy,k01=omx*fy,k11=fx*fy;
    const x0Ok=xi>=0&&xi<w,x1Ok=xi+1>=0&&xi+1<w,y0Ok=yi>=0&&yi<h,y1Ok=yi+1>=0&&yi+1<h;
    const row0=xi*h,row1=(xi+1)*h;
    for(let k=0;k<nCh;k++){
     const A=mask[k];
     let wv=0;
     if(x0Ok){if(y0Ok&&k00>0)wv+=k00*A[row0+yi];if(y1Ok&&k01>0)wv+=k01*A[row0+yi+1]}
     if(x1Ok){if(y0Ok&&k10>0)wv+=k10*A[row1+yi];if(y1Ok&&k11>0)wv+=k11*A[row1+yi+1]}
     if(!(wv>1e-4))continue;
     if(!st.base.has(c))this.saveCol(c);
     const ch=chans[k],b=st.base.get(c),i=cOff+r,bLg=b[sl.lg]?.[ch]?.[r]??0;if(wv<bLg)continue;
     fLg[ch][i]=wv;fLx[ch][i]=clamp(c-cs,-400,400);fLy[ch][i]=clamp((r-rs)*invRm1,-.5,.5);wrote=true;
    }
   }
  }
  const dc0=Math.min(t0,P0?P0.c0:t0),dc1=Math.max(t1,P0?P0.c1:t1),dr0=Math.min(q0,P0?P0.r0:q0),dr1=Math.max(q1,P0?P0.r1:q1);
  L.prev={c0:t0,c1:t1,r0:q0,r1:q1};
  if(wrote||P0)this.liftDirty(dc0,dc1,dr0,dr1);
 }
 /** Gradient: the chosen tool's effect rises from A to B (its curve = the tip profile read from the rim to the centre), in a corridor of
     ± Size around the drag (soft edges by Hardness). Geometry on SCREEN (like the tip), so the corridor looks and acts the same at any zoom. */
 gradientFill(){
  const st=this.stroke,s=this.session,core=P(),R=core.ROWS;if(!st||!s)return;
  const tool=this.gradTool,put=this.writer(tool,st.alt&&false);if(!put)return;
  let a={x:st.start.x,y:st.start.y},b={x:st.last.x,y:st.last.y};
  if(st.shift){if(Math.abs(b.x-a.x)>=Math.abs(b.y-a.y))b.y=a.y;else b.x=a.x}
  const L=Math.hypot(b.x-a.x,b.y-a.y);if(L<3){this.notice('Gradient: drag a little further (from where the effect starts to where it is full).',2500);return}
  const ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,half=this.size,ga=this.geometry(a.x,a.y,st.lane),gb=this.geometry(b.x,b.y,st.lane),rect=ga.rect,laneTop=rect.top+st.lane*ga.laneH,f=this.fv();
  /* cell → screen: column / row back to pixels */
  const v=this.activeViewport(),span=Math.max(1,v.end-v.start),pxX=c=>rect.left+((s.lay.first+c*core.HOP+core.N/2)-v.start)/span*rect.width,pxY=r=>laneTop+(1-(r/(R-1)-f.lo)/(f.hi-f.lo))*ga.laneH;
  const prof=t=>this.tipKern(1-t);/* rim → centre: rises from 0 to 1 */
  const fall=!!st.alt,inner=this.profile==='hard'?1:Math.min(.98,this.hardness);
  const xs=[ga.frameRaw??ga.frame,gb.frameRaw??gb.frame].map(fr=>(fr-(s.lay.first+core.N/2))/core.HOP),ys=[ga.uRaw??ga.u,gb.uRaw??gb.u].map(u=>u*(R-1));
  const pad=c=>c,colPad=half*ga.framesPerPx/core.HOP+1,rowPad=half*ga.uPerPx*(R-1)+1;
  this.cells(Math.min(...xs)-colPad,Math.max(...xs)+colPad,Math.min(...ys)-rowPad,Math.max(...ys)+rowPad,(c,r)=>{
   const dx=pxX(c)-a.x,dy=pxY(r)-a.y,t=(dx*ux+dy*uy)/L,d=Math.abs(-dx*uy+dy*ux)/half;if(t<0||t>1||d>=1)return 0;
   const side=d<=inner?1:kern((d-inner)/(1-inner),0);return side*prof(fall?1-t:t);
  },put);
 }
 /** Line: a straight, thin tone line from press to release (Shift: constant pitch); the core plays it as a sine gliding along the line */
 lineDabs(){
  const st=this.stroke,s=this.session,core=P(),R=core.ROWS;if(!st||!s)return;
  const a=st.start,b=st.last,uA=a.uRaw??a.u,uB=st.shift?uA:(b.uRaw??b.u);
  const ca=((a.frameRaw??a.frame)-(s.lay.first+core.N/2))/core.HOP,cb=((b.frameRaw??b.frame)-(s.lay.first+core.N/2))/core.HOP,ra=uA*(R-1),rb=uB*(R-1);
  const g=this.geometry(b.x,b.y,st.lane),{rc}=this.brushAt(g),th=2.4,tc=Math.max(.8,rc*.1),put=this.writer('line',st.alt);/* a thin line: the core plays it as ONE sine at the painted pitch */
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(cb-ca),Math.abs(rb-ra)/th))*2);
  for(let k=0;k<=n;k++){const t=k/n,cc=ca+(cb-ca)*t,rw=ra+(rb-ra)*t;this.cells(cc-tc,cc+tc,rw-th,rw+th,(c,r)=>kern(Math.hypot((c-cc)/tc,(r-rw)/th),.4),put)}
 }
 /** Stamp: the stamp's picture (scaled, rotated, mirrored) becomes energy in the grid; Alt carves its shape out of what is there */
 placeStamp(g){
  const st=this.stroke,s=this.session,stamp=this.stamp;if(!st||!s||!stamp)return;
  const core=P(),R=core.ROWS,pl=this.stampPlace(g,st.shift),framePos=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame,col=(framePos-(s.lay.first+core.N/2))/core.HOP,row=pl.u*(R-1),I=this.intensity,F=s.fields;
  const sample={grain:.7},grains=new Map();
  const weight=(c,r)=>{const v=this.stampSample(c-col,-(r-row)/pl.rpsr,pl,sample);if(v>1e-4)grains.set(c*R+r,sample.grain);return v};
  let put;
  if(st.alt)put=(i,r,ch,b,v)=>{const vv=clamp(1+20*Math.log10(Math.max(v,1e-6))/42,0,1),k=Math.max(0,1-I*vv);F.gain[ch][i]=b.gain[ch][r]*k;if(F.add&&b.add)F.add[ch][i]=b.add[ch][r]*k};
  else{const amp=Math.pow(10,-24*(1-I)/20)*(stamp.ref||1);put=(i,r,ch,b,v,c)=>{F.add[ch][i]=b.add[ch][r]+amp*v;const gr=grains.get(c*R+r)??.7,g0=b.grain[ch][r];F.grain[ch][i]=g0+(gr-g0)*Math.min(1,v*4)}}
  this.cells(col-pl.ex,col+pl.ex,row-pl.ey*pl.rpsr,row+pl.ey*pl.rpsr,weight,put);
  if(st.box.c1<0)this.notice('The stamp lies outside the spectral window.',2500);
 }
 /** Capture (R): a rectangle drawn over the spectrum becomes a stamp — taken from the sound you hear (the preview while strokes are open).
     Alt: the rectangle is cut out of the audio as well (one stroke). */
 captureGesture(event){
  this._abortGesture?.();
  const g0=this.geometry(event.clientX,event.clientY,this.laneLock),id=event.pointerId;
  this.capture={x0:event.clientX,y0:event.clientY,x1:event.clientX,y1:event.clientY,lane:g0.lane,alt:event.altKey};
  const cleanup=()=>{root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);if(this._abortGesture===abort)this._abortGesture=null};
  const abort=()=>{cleanup();this.capture=null;this.requestDraw()};
  const move=e=>{if(e.pointerId!==id||!this.capture)return;e.stopPropagation();Object.assign(this.capture,{x1:e.clientX,y1:e.clientY,alt:e.altKey});this.requestDraw()};
  const up=e=>{if(e.pointerId!==id)return;e.stopPropagation();cleanup();
   const c=this.capture;this.capture=null;this.requestDraw();if(c&&e.type==='pointerup'){if(this.tool==='donor'||this.tool==='donorExtract')this.captureDonor(c);else this.captureRect(c)}};
  this._abortGesture=abort;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);this.requestDraw();
 }
 /** Freehand Lasso gesture for DNA Extract: traces an arbitrary polygon over the time-frequency spectrum */
 extractLassoGesture(event){
  this._abortGesture?.();
  const g0=this.geometry(event.clientX,event.clientY,this.laneLock),id=event.pointerId;
  this.extractLasso={lane:g0.lane,points:[{x:event.clientX,y:event.clientY,frame:g0.frame,u:g0.u}]};
  const cleanup=()=>{root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);if(this._abortGesture===abort)this._abortGesture=null};
  const abort=()=>{cleanup();this.extractLasso=null;this.requestDraw()};
  const move=e=>{
   if(e.pointerId!==id||!this.extractLasso)return;
   e.stopPropagation();
   const pts=this.extractLasso.points,last=pts[pts.length-1];
   if(Math.hypot(e.clientX-last.x,e.clientY-last.y)<4)return;
   const g=this.geometry(e.clientX,e.clientY,this.extractLasso.lane);
   pts.push({x:e.clientX,y:e.clientY,frame:g.frame,u:g.u});
   this.requestDraw();
  };
  const up=e=>{
   if(e.pointerId!==id)return;
   e.stopPropagation();
   cleanup();
   const lasso=this.extractLasso;this.extractLasso=null;this.requestDraw();
   if(lasso&&e.type==='pointerup')this.captureDonorLasso(lasso);
  };
  this._abortGesture=abort;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  this.requestDraw();
 }
 captureRect(c){
  const ed=this.ed,doc=ed.doc,core=P(),R=core.ROWS,sr=doc.sampleRate,a=this.geometry(c.x0,c.y0,c.lane),b=this.geometry(c.x1,c.y1,c.lane);
  let f0=Math.round(Math.min(a.frame,b.frame)),f1=Math.round(Math.max(a.frame,b.frame));const u0=Math.min(a.u,b.u),u1=Math.max(a.u,b.u);
  if(f1-f0<core.HOP*3||(u1-u0)*(R-1)<3){this.notice('Capture: drag a larger rectangle over the spectrum.',2500);return}
  if(f1-f0>sr*8){f1=f0+sr*8;this.notice('Capture is limited to 8 s.',2500)}
  /* the sound as heard: the preview of open strokes, else the document; L+R → mid of both, L/R → the lane where the gesture happened */
  const src=this.previewChannels()||doc.channels,chs=src.length<2||ed.channel==='all'?src.slice(0,2):[src[clamp(c.lane??(ed.channel==='R'?1:0),0,src.length-1)]];
  const e0=Math.max(0,f0-core.N),e1=Math.min(doc.frames,f1+core.N),mono=new Float32Array(e1-e0);for(const ch of chs)for(let i=0;i<mono.length;i++)mono[i]+=ch[e0+i]/chs.length;
  const an=core.analyze({start:e0,channels:[mono]},sr,f0,f1),lay=an.lay,ax=core.axis(sr),spec=an.spec[0],K=core.K;
  const frames=[];for(let m=0;m<lay.frames;m++){const ctr=lay.first+m*core.HOP+core.N/2;if(ctr>=f0&&ctr<=f1)frames.push(m)}
  const r0=Math.ceil(u0*(R-1)),r1=Math.floor(u1*(R-1)),W=frames.length,H=r1-r0+1;if(W<2||H<2){this.notice('Capture: drag a larger rectangle over the spectrum.',2500);return}
  const mags=new Float32Array(W*H);let peak=0;
  for(let x=0;x<W;x++){const o=frames[x]*K,mag=k=>Math.hypot(spec.re[o+k],spec.im[o+k]);
   for(let y=0;y<H;y++){const r=r1-y,hz=core.uToHz(r/(R-1),sr),kl=core.uToHz((r-.5)/(R-1),sr)/ax.binHz,kh=core.uToHz((r+.5)/(R-1),sr)/ax.binHz;let v=0;
    if(kh-kl<1){const kf=hz/ax.binHz,k0=Math.floor(kf),fr=kf-k0;if(k0>=1&&k0<K-1)v=mag(k0)*(1-fr)+mag(k0+1)*fr}else for(let k=Math.max(1,Math.ceil(kl));k<=Math.min(K-2,Math.floor(kh));k++)v=Math.max(v,mag(k));
    mags[y*W+x]=v;if(v>peak)peak=v}}
  if(peak<=1e-9){this.notice('Capture: the rectangle is silent.',2500);return}
  for(let i=0;i<mags.length;i++)mags[i]/=peak;
  const n=this.captures.length+1,lo=core.uToHz(u0,sr),hi=core.uToHz(u1,sr),fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'';
  const stamp={id:'capture:'+n+':'+Date.now(),name:`Capture ${n} · ${((f1-f0)/sr).toFixed(2)} s · ${fmt(lo)}–${fmt(hi)} Hz`,category:'Captured',kind:'capture',color:'#67e8f9',width:W,height:H,data:mags,grainData:new Float32Array(W*H).fill(.85),
   ref:peak/((core.N/4)*.125),uPerRow:1/(R-1),natU:(r0+r1)/2/(R-1)};
  const resolved=resolveTimbrePeaks(spec,frames,core,sr,H,r1);
  if(resolved){for(let y=0;y<H;y++)resolved.noiseProf[y]/=peak;Object.defineProperty(stamp,'timbreResolved',{value:{sr,data:resolved},configurable:true})}
  this.captures.unshift(stamp);this.stamp=stamp;this.timbreUseDonor=false;this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.stampPhase='stamping';this.fillStampSelect();this.syncStamp();
  const doCut=!!(c.alt||this.stampCut);
  if(doCut){/* cut it out: gain 0 over the rectangle with matching soft edges as one undoable stroke */
   const mid=(f0+f1)/2,s=this.ensureSession(mid,Math.round((f1-f0)/2+sr*.5));
   if(s){const chans=this.paintChans(c.lane);
    this.stroke={id:-1,tool:'eraser',chans,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},alt:false,shift:false};
    const cA=(f0-(s.lay.first+core.N/2))/core.HOP,cB=(f1-(s.lay.first+core.N/2))/core.HOP,F=s.fields;
    const soft=clamp(this.stampSoft,0,1),edge=(x,lo,hi)=>clamp(Math.min(x-lo,hi-x)+1,0,1);
    const mask=(cc,r)=>soft>1e-4?this.stampEdge((cc-cA)/Math.max(1,cB-cA),(r-r0)/Math.max(1,r1-r0)):edge(cc,cA,cB)*edge(r,r0,r1);
    this.cells(cA-1,cB+1,r0-1,r1+1,mask,(i,r,ch,base,w)=>{const k=1-w;F.gain[ch][i]=base.gain[ch][r]*k;if(F.add&&base.add)F.add[ch][i]=base.add[ch][r]*k});
    this.endStroke();}
  }
  this.notice(this.tool==='timbre'?`${stamp.name} captured${doCut?' and cut out':''} · paint it along a stroke: its fundamental follows the pointer.`:`${stamp.name} captured${doCut?' and cut out':''} · click to place (Soft ${Math.round(this.stampSoft*100)} % · right-click: clear · Shift: original pitch).`,3500);
 }
 endStroke(){
  const st=this.stroke;
  if(st?.tool==='gradient'&&this.session){
   const lo=Math.min(st.start.frame,st.last.frame),hi=Math.max(st.start.frame,st.last.frame),sr=this.ed.doc.sampleRate;
   if(this.ensureSession(Math.round((lo+hi)/2),Math.round((hi-lo)/2+sr*.5))){this.ensureFields(this.fieldsFor('gradient'));this.gradientFill()}
  }
  if(st?.tool==='line'&&this.session){
   /* the line may reach beyond the window it started in: widen it first (nothing of this stroke is written yet) */
   const lo=Math.min(st.start.frame,st.last.frame),hi=Math.max(st.start.frame,st.last.frame),sr=this.ed.doc.sampleRate;
   if(this.ensureSession(Math.round((lo+hi)/2),Math.round((hi-lo)/2+sr*.5))){this.ensureFields(this.fieldsFor('line'));this.lineDabs()}
  }
  if(st?.tool==='donor'&&this.donorBlendSlot&&st.box.c1>=0)this.blendDonorStroke(st);
  const s=this.session;
  this.stroke=null;
  if(st&&st.tool!=='partial'&&this.pEdit){this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.syncPartials()}
  if(!st||!s||st.box.c1<0){this.flushVis();this.requestDraw();if(this.renderQueued&&!this.workerBusy)this.flushQueuedRender();return}
  const {c0,c1}=st.box,R=P().ROWS,al=this.activeLayer(s),F=al?al.fields:s.fields;
  /* undo entry: the touched columns before and after (whole columns, so later strokes with other row ranges compose exactly) */
  const cols=[...st.base.keys()].sort((a,b)=>a-b),fieldCount=Object.keys(F).length;
  const after=new Map(cols.map(c=>{const o=c*R,v={};for(const n of Object.keys(F))v[n]=F[n].map(f=>f.slice(o,o+R));return [c,v]}));
  const bytes=cols.length*fieldCount*s.C*R*4*2;
  const hasTimeWarp=!!(st.lift||st.star||st.lasso||st.tool==='morph'||st.tool==='clone'||st.tool==='smear'||st.tool==='freeze');
  let beforeRev=0,afterRev=0;
  if(al){
   beforeRev=al.rev||1;
   afterRev=this.nextLayerRev(al);
   al.strokeCount=(al.strokeCount||0)+1;
   const g=this.ensureMaterialGraph(s);
   if(g&&MG())MG().markDirtySpan(g,al.id,c0,c1,{hasTimeWarp});
  }
  this.markCompDirty(s,c0,c1);this._layersHaveContent=true;
  this.undoStack.push({id:++this._strokeIdSeq,kind:'stroke',layerId:al?.id||null,beforeRev,afterRev,hasTimeWarp,cols,before:st.base,after,c0,c1,bytes});this.redoStack=[];s.version++;
  /* Bound open-session undo memory without losing any painted fields: compact oldest snapshots beyond MAX_UNDO_BYTES while keeping >= 6 recent strokes undoable. */
  let uBytes=this.undoBytes(),pruned=0;
  while(this.undoStack.length>6&&uBytes>MAX_UNDO_BYTES){const drop=this.undoStack.shift();uBytes-=drop?.bytes||0;pruned++}
  if(pruned)this.notice(`Many open strokes (${this.activeStrokeCount()}) — oldest undo snapshots trimmed; click Apply Spectral to bake cleanly.`,4200);
  else if(st.clippedEdge)this.notice(`Reached the ${MAX_SEC} s spectral window edge — paint there again to auto-apply and continue seamlessly.`,3600);
  else if(this.activeStrokeCount()===SOFT_APPLY_STROKES)this.notice(`${SOFT_APPLY_STROKES} open spectral strokes — click Apply Spectral anytime to bake into 1 clean audio baseline.`,3800);
  this.flushVis();
  SPEC()?.setInteractivePriority?.('normal');
  this.ed.setStatus(`Spectral stroke ${this.undoStack.length}${al?' on '+al.name:''} · rendering audio to match visual…`);
  this.scheduleRender(this._lastRenderMs>250?140:70);
  this.scheduleAutoSaveDraft?.();
 }
 writeEntry(entry,which){
  const s=this.session,R=P().ROWS;
  if(entry.kind==='layerOp'){
   const snap=entry[which];
   if(snap&&LAY()){
    s.layers=snap.layers.map(l=>({...l,fields:LAY().cloneFields(l.fields)}));
    s.activeLayerId=snap.activeLayerId||s.layers[0]?.id||null;
    const al=this.activeLayer(s);
    if(al)s.fields=al.fields;
   }
   s.compKey='';s.compStructKey='';s.compFields=null;s.compDirty=null;
   this.refreshLayersDirtyFlag(s);
   this.warp=null;s.liveDirty=null;s.visDirty=null;s.version++;
   this.updateVis(0,s.lay.frames-1,0,R-1);
   return;
  }
  const targetLayer=entry.layerId&&s.layers?.length?s.layers.find(l=>l.id===entry.layerId):this.activeLayer(s);
  const F=targetLayer?targetLayer.fields:s.fields;
  const defs=P().FIELD_DEFAULTS;
  /* Restore all fields recorded in this entry; on Undo ('before'), also reset fields created mid-stroke (present in 'after' but not 'before') back to their default! */
  for(const c of entry.cols){
   const v=entry[which].get(c),other=entry[which==='before'?'after':'before']?.get(c),o=c*R;
   if(v){
    for(const n of Object.keys(v)){
     if(!F[n]){const d=defs[n]||0;F[n]=Array.from({length:s.C},()=>{const f=new Float32Array(s.lay.frames*R);if(d)f.fill(d);return f})}
     for(let ch=0;ch<s.C;ch++)F[n][ch].set(v[n][ch],o);
    }
   }
   if(which==='before'&&other){
    for(const n of Object.keys(other)){
     if(v&&n in v)continue;
     if(!F[n])continue;
     const d=defs[n]||0;
     for(let ch=0;ch<s.C;ch++)F[n][ch].fill(d,o,o+R);
    }
   }
  }
  if(targetLayer){
   const targetRev=which==='before'?entry.beforeRev:entry.afterRev;
   if(Number.isFinite(targetRev)&&targetRev>0){
    targetLayer.rev=targetRev;
   }else{
    this.nextLayerRev(targetLayer);
   }
   if(which==='before'&&!entry.cleared)targetLayer.strokeCount=Math.max(0,(targetLayer.strokeCount||0)-1);
   else if(which==='after'&&!entry.cleared)targetLayer.strokeCount=(targetLayer.strokeCount||0)+1;
   const g=this.ensureMaterialGraph(s);
   if(g&&MG()&&Number.isFinite(entry.c0)&&Number.isFinite(entry.c1))MG().markDirtySpan(g,targetLayer.id,entry.c0,entry.c1,{hasTimeWarp:!!entry.hasTimeWarp});
  }
  const al=this.activeLayer(s);
  if(al)s.fields=al.fields;
  s.compKey='';s.compStructKey='';s.compFields=null;s.compDirty=null;
  this.refreshLayersDirtyFlag(s);
  this.warp=null;s.liveDirty=null;s.visDirty=null;s.version++;
  if(targetLayer&&(targetLayer.offsetCols||targetLayer.offsetRows))this.updateVis(0,s.lay.frames-1,0,R-1);
  else this.updateVis(entry.c0,entry.c1,0,R-1);
 }
 undo(){
  if(this.applying)return false;
  if(this.stroke)this.finishActiveStroke?.();
  if(!this.undoStack.length||!this.session)return false;
  const e=this.undoStack.pop();this.writeEntry(e,'before');this.redoStack.push(e);
  if(e===this.pEdit){this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.syncPartials()}
  if(!this.dirty){
   if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
   if(this.pending){this.pending.resolve(false);this.pending=null}
   this.cancelQueuedRenders();
   this.session.preview=null;this.session.asset=null;this.warp=null;this.session.liveDirty=null;this.session.visDirty=null;this.session.renderedVersion=this.session.version;
   this.ed.options.onViewChange?.();this.ed.setStatus(e.kind==='layerOp'?`Undone: ${e.label||'layer action'}.`:'All spectral strokes undone · the original audio shows again (Redo brings them back).');
   this.notifyAudioChanged();
   if(this.ed?.activePortableFxCount?.()>0)this.scheduleAutoSaveDraft?.();
   else void this.clearAutoSavedDraft?.();
  }else{
   this.warp=null;this.session.liveDirty=null;
   this.ed.setStatus(e.kind==='layerOp'?`Undone: ${e.label||'layer action'}.`:(e.cleared?'Cleared spectral strokes restored.':'Spectral stroke undone.'));
   if(!this.restoreCachedRender())this.scheduleRender();
   this.scheduleAutoSaveDraft?.();
  }
  this.sync();return true;
 }
 redo(){
  if(this.applying)return false;
  if(this.stroke)this.finishActiveStroke?.();
  if(!this.redoStack.length||!this.session)return false;
  const e=this.redoStack.pop();this.writeEntry(e,'after');this.undoStack.push(e);
  if(!this.dirty){
   if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
   if(this.pending){this.pending.resolve(false);this.pending=null}
   this.cancelQueuedRenders();
   this.session.preview=null;this.session.asset=null;this.warp=null;this.session.liveDirty=null;this.session.visDirty=null;this.session.renderedVersion=this.session.version;
   this.ed.options.onViewChange?.();this.ed.setStatus(e.kind==='layerOp'?`Redone: ${e.label||'layer action'}.`:'Spectral clear redone.');this.notifyAudioChanged();
   if(this.ed?.activePortableFxCount?.()>0)this.scheduleAutoSaveDraft?.();
   else void this.clearAutoSavedDraft?.();
   this.sync();return true;
  }
  this.warp=null;this.session.liveDirty=null;
  this.ed.setStatus(e.kind==='layerOp'?`Redone: ${e.label||'layer action'}.`:'Spectral stroke redone.');
  if(!this.restoreCachedRender())this.scheduleRender();
  this.scheduleAutoSaveDraft?.();
  this.sync();return true;
 }
 clear(onlyActive=false){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s)return;
  const multi=s.layers&&s.layers.length>1;
  const al=this.activeLayer(s);
  if((onlyActive||multi)&&al?.locked){this.notice(`${al.name} is locked — unlock it in Spectral Layers to clear.`,2800);return}
  if(!this.dirty&&!onlyActive){this.discard('Spectral session closed · the original audio is untouched.');return}
  const core=P(),R=core.ROWS,M=s.lay.frames,F=al?al.fields:s.fields,defs=core.FIELD_DEFAULTS;
  const names=Object.keys(F),cols=[],before=new Map(),after=new Map();
  let hadTimeWarp=false;
  for(let c=0;c<M;c++){
   const o=c*R;let dirtyCol=false;
   for(const n of names){const d=defs[n]||0;for(let ch=0;ch<s.C;ch++){const a=F[n][ch];for(let r=0;r<R;r++)if(a[o+r]!==d){dirtyCol=true;if(n==='dx'||n.startsWith('lx')||n.startsWith('ly')||n.startsWith('lg')||n==='lv'||n==='smear'||n==='freeze')hadTimeWarp=true;break}if(dirtyCol)break}if(dirtyCol)break}
   if(!dirtyCol)continue;
   cols.push(c);
   const bv={},av={};
   for(const n of names){
    const d=defs[n]||0;
    bv[n]=F[n].map(f=>f.slice(o,o+R));
    av[n]=Array.from({length:s.C},()=>{const f=new Float32Array(R);if(d)f.fill(d);return f});
    for(let ch=0;ch<s.C;ch++)F[n][ch].fill(d,o,o+R);
   }
   before.set(c,bv);after.set(c,av);
  }
  if(!cols.length){
   if(onlyActive||multi){this.notice(`${al?.name||'Active layer'} is already empty.`,2400);return}
   this.discard('Spectral edits cleared · the original audio is untouched.');return;
  }
  const clearBytes=cols.length*names.length*s.C*R*4*2;
  let beforeRev=0,afterRev=0;
  if(al){
   beforeRev=al.rev||1;
   afterRev=this.nextLayerRev(al);
   al.strokeCount=0;
   const g=this.ensureMaterialGraph(s);
   if(g&&MG())MG().markDirtySpan(g,al.id,cols[0],cols[cols.length-1],{hasTimeWarp:hadTimeWarp});
  }
  s.compKey='';s.compStructKey='';s.compFields=null;s.compDirty=null;
  this.refreshLayersDirtyFlag(s);
  const stillDirty=this._layersHaveContent;
  this.undoStack.push({id:++this._strokeIdSeq,kind:'stroke',layerId:al?.id||null,beforeRev,afterRev,hasTimeWarp:hadTimeWarp,cols,before,after,c0:cols[0],c1:cols[cols.length-1],cleared:!stillDirty,bytes:clearBytes});
  this.redoStack=[];this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.warp=null;s.liveDirty=null;s.visDirty=null;this.bypassPreview=false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  s.version++;
  this.updateVis(0,M-1,0,R-1);
  if(stillDirty){
   this.scheduleRender(0);
   this.scheduleAutoSaveDraft?.();
   this.notice(`Cleared ${al?.name||'active layer'} (other layers remain active) · Ctrl+Z restores it.`,3600);
  }else{
   s.preview=null;s.asset=null;s.renderedVersion=s.version;
   this.ed.options.onViewChange?.();
   this.notifyAudioChanged();
   void this.clearAutoSavedDraft?.();
   this.notice(multi?`Cleared ${al?.name||'active layer'} · Ctrl+Z brings it back.`:'Spectral strokes cleared · Ctrl+Z / ↶ Undo brings them back.',3800);
  }
  this.sync();
 }
 async apply(){
  if(this.applying)return false;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session,ed=this.ed;if(!s||!this.dirty)return true;
  this.bypassPreview=false;
  if(!sameAudioDoc(s.doc,ed.doc)){this.discard('The audio changed: the open spectral edits were discarded.');return false}
  s.doc=ed.doc;
  if(this._layerOpacityTimer){root.clearTimeout(this._layerOpacityTimer);this._layerOpacityTimer=0}
  if(this._pSliderTimer||this._pDragCommitTimer){
   if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
   if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
   if(this.pSel.size)this.rewritePartials();
  }
  let paramDirty=false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0;paramDirty=true}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0;paramDirty=true}
  if(paramDirty){s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.matGraph?.cache?.clear();s.version++}
  /* Guard against wiping layers when all edited layers are muted or at 0% opacity. */
  const defs=P().FIELD_DEFAULTS,compNow=this.compositeFields(s);
  const untouchedIn=(F,c)=>{for(const n of Object.keys(F)){const a=F[n]?.[c],d=defs[n]||0;if(!a)continue;for(let i=0;i<a.length;i++)if(a[i]!==d)return false}return true};
  let anyActiveEffect=false;
  for(let c=0;c<s.C;c++)if(!untouchedIn(compNow,c)){anyActiveEffect=true;break}
  if(!anyActiveEffect){
   this.notice('All edited spectral layers are currently muted or at 0% opacity — unmute a layer before Apply Spectral, or click Clear.',4400);
   this.sync();return false;
  }
  this.applying=true;
  if(this.applyBtn)this.applyBtn.disabled=true;
  try{
   if(this.needsRender()||!s.preview){
    ed.setStatus('Finishing the spectral render…');
    const rendered=await this.ensureRendered();
    if(!rendered||this.session!==s||!s.preview||s.renderedVersion!==s.version){
     this.notice('Spectral render did not finish yet — your layers were kept safely. Try Apply Spectral again.',4200);
     return false;
    }
   }
   if(this.session!==s||!sameAudioDoc(s.doc,ed.doc)||!s.preview)return false;
   s.doc=ed.doc;
   const core=root.__XenWaveCoreW01,doc=ed.doc,F=this.compositeFields(s);
   const channels=doc.channels.map((orig,c)=>{if(c>=s.C||untouchedIn(F,c))return orig;const out=orig.slice();out.set(s.preview[c],s.a);return out});
   /* the purple mask stays as it was: it decides what is heard and sent on, painting does not move it */
   const edited=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:s.sr,selection:{...doc.selection}},{label:'spectral paint'});
   /* SPECTRAL-LAYERS-01: archive a sparse column snapshot + pre-bake doc so the user can reopen all layers non-destructively after Apply */
   const layerCount=s.layers?.length||1;
   let archKey=null;
   if(LAY()&&s.layers?.length){
    const packed=LAY().packLayerStack(s,defs,P().ROWS);
    if(packed){
     archKey=edited.id+':'+edited.revision;
     this._appliedLayerArchives.set(archKey,{packed,preDoc:doc,appliedId:edited.id,appliedRev:edited.revision,layerCount,engine:this.engine,savedAt:Date.now()});
     while(this._appliedLayerArchives.size>8){const firstKey=this._appliedLayerArchives.keys().next().value;this._appliedLayerArchives.delete(firstKey)}
    }
   }
   const preApplyDraft=this.currentDraftIdentity?.(doc);
   if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
   const strokes=this.activeStrokeCount(),adoptAsset=s.asset,dirtyRange={start:s.a,end:s.b};
   /* Snapshot state so a publish() error restores the open session losslessly instead of dropping user work. */
   const rollback={session:this.session,undoStack:this.undoStack,redoStack:this.redoStack,layersHaveContent:this._layersHaveContent,pSel:this.pSel,pEdit:this.pEdit,pLevel:this.pLevel,pCents:this.pCents,pSnap:this.pSnap,pDonor:this.pDonor};
   this.session=null;this.undoStack=[];this.redoStack=[];this._layersHaveContent=false;this.warp=null;this.warpImg=null;this.warpPx=null;this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
   this.clearOverlay();
   const layerNote=layerCount>1?`, ${layerCount} layers archived`:' · Reopen Layers available';
   try{
    await ed.publish(edited,`Spectral paint applied (${strokes} stroke${strokes>1?'s':''}, ${ENGINES.find(e=>e[0]===this.engine)[1]}${layerNote})`,{preserveChain:true,adoptAsset,dirtyRange});
   }catch(err){
    this.session=rollback.session;this.undoStack=rollback.undoStack;this.redoStack=rollback.redoStack;this._layersHaveContent=rollback.layersHaveContent;this.pSel=rollback.pSel;this.pEdit=rollback.pEdit;this.pLevel=rollback.pLevel;this.pCents=rollback.pCents;this.pSnap=rollback.pSnap;this.pDonor=rollback.pDonor;
    if(archKey)this._appliedLayerArchives.delete(archKey);
    this.notice('Apply Spectral failed — your open layers were preserved: '+(err?.message||err),4800);
    return false;
   }
   this.resetInteractionState?.({finishStroke:false,clearHover:false});
   if(preApplyDraft)void this.clearAutoSavedDraft?.(preApplyDraft);
   return true;
  }finally{this.applying=false;this.sync()}
 }
 /* ---------- overlay: live picture, session frame, edit tint, brush ring, stamp ghost ---------- */
 flushVis(){
  const s=this.session;if(!s?.visDirty)return;
  const d=s.visDirty;s.visDirty=null;
  this.updateVis(d.c0,d.c1,d.r0,d.r1);
 }
 updateVis(c0,c1,r0,r1){
  const s=this.session;if(!s)return;const R=P().ROWS,M=s.lay.frames;
  c0=Math.max(0,c0|0);c1=Math.min(M-1,c1|0);r0=Math.max(0,r0|0);r1=Math.min(R-1,r1|0);
  if(c1<c0||r1<r0)return;
  const w=c1-c0+1,h=r1-r0+1;
  let img=this._visScratch;
  if(img&&(img.width!==w||img.height!==h))img=null;
  const layApi=LAY();
  /* Layer Color View: tint each effective spectral layer in its signature palette color so overlapping layers are visually distinguishable */
  if(this.layerColorMode&&layApi&&s.layers?.length){
   const eff=layApi.effectiveLayers(s.layers);
   for(let ch=0;ch<s.C;ch++){
    let v=s.vis[ch];if(!v){v=s.vis[ch]=document.createElement('canvas');v.width=M;v.height=R}
    const g=v.getContext('2d');
    if(!img)img=this._visScratch=g.createImageData(w,h);
    const px=img.data;px.fill(0);
    for(let li=0;li<eff.length;li++){
     const layer=eff[li],LF=layer.fields;if(!LF)continue;
     const rgb=layApi.hexToRgb(layer.color),alpha=clamp(layer.opacity,0,1);
     const offC=layer.offsetCols|0,offR=layer.offsetRows|0;
     const G=LF.gain?.[ch],D=LF.dy?.[ch],X=LF.dx?.[ch],AD=LF.add?.[ch],LVF=LF.lv?.[ch],PINF=LF.pin?.[ch];
     const BL=LF.blur?.[ch],GT=LF.gate?.[ch],SM=LF.smear?.[ch],DG=LF.dodge?.[ch],PH=LF.phase?.[ch],WD=LF.width?.[ch],FZ=LF.freeze?.[ch];
     const names=Object.keys(LF),FXS=names.filter(n=>n.startsWith('fx:')).map(n=>LF[n][ch]),DNS=names.filter(n=>n.startsWith('dn:')).map(n=>LF[n][ch]);
     const LGS=P().LIFT_SLOTS.map(([,,lgN])=>LF[lgN]?.[ch]).filter(Boolean);
     for(let c=c0;c<=c1;c++){
      const sc=c-offC;if(sc<0||sc>=M)continue;
      const soff=sc*R;
      for(let r=r0;r<=r1;r++){
       const sr2=r-offR;if(sr2<0||sr2>=R)continue;
       const i=soff+sr2;
       let str=0;
       if(G){const gv=G[i]*(LVF?1-LVF[i]:1);if(gv>1.001)str=Math.max(str,Math.min(1,Math.log2(gv)/2.5));else if(gv<.999)str=Math.max(str,1-gv)}
       if(D||X){const mv=Math.min(1,(D?Math.abs(D[i])*R/20:0)+(X?Math.abs(X[i])/8:0));if(mv>.02)str=Math.max(str,mv)}
       if(AD&&AD[i]>1e-4)str=Math.max(str,Math.min(1,.35+AD[i]));
       if(PINF&&PINF[i]>.02)str=Math.max(str,PINF[i]);
       for(const A of LGS)if(A[i]>.02)str=Math.max(str,A[i]);
       for(const A of FXS)if(A[i]>1e-3)str=Math.max(str,A[i]);
       for(const A of DNS)if(A[i]>1e-3)str=Math.max(str,A[i]);
       if(BL&&BL[i])str=Math.max(str,Math.abs(BL[i]));
       if(DG&&DG[i])str=Math.max(str,Math.abs(DG[i]));
       if(SM&&SM[i])str=Math.max(str,SM[i]);
       if(GT&&GT[i])str=Math.max(str,Math.abs(GT[i]));
       if(PH&&PH[i])str=Math.max(str,Math.abs(PH[i]));
       if(WD&&WD[i])str=Math.max(str,Math.abs(WD[i]));
       if(FZ&&FZ[i])str=Math.max(str,FZ[i]);
       if(!(str>1e-3))continue;
       const sa=clamp(str*alpha*.72,0,.86),o=((r1-r)*w+(c-c0))*4;
       const da=px[o+3]/255,outA=sa+da*(1-sa);
       if(outA>1e-5){
        px[o]=(rgb[0]*sa+px[o]*da*(1-sa))/outA;
        px[o+1]=(rgb[1]*sa+px[o+1]*da*(1-sa))/outA;
        px[o+2]=(rgb[2]*sa+px[o+2]*da*(1-sa))/outA;
        px[o+3]=outA*255;
       }
      }
     }
    }
    g.putImageData(img,c0,R-1-r1);
   }
   this.requestDraw();
   return;
  }
  const F=this.compositeFields(s);
  // putImageData copies synchronously. All RGBA bytes are overwritten for each channel.
  const names=Object.keys(F);
  const fxNames=names.filter(n=>n.startsWith('fx:')),dnNames=names.filter(n=>n.startsWith('dn:'));
  for(let ch=0;ch<s.C;ch++){
   let v=s.vis[ch];if(!v){v=s.vis[ch]=document.createElement('canvas');v.width=M;v.height=R}
   const g=v.getContext('2d');
   if(!img)img=this._visScratch=g.createImageData(w,h);
   const px=img.data,G=F.gain[ch],D=F.dy[ch],X=F.dx[ch];
   const FXS=fxNames.map(n=>F[n][ch]),DNS=dnNames.map(n=>F[n][ch]),AD=F.add?.[ch],BL=F.blur?.[ch],GT=F.gate?.[ch],SM=F.smear?.[ch],DG=F.dodge?.[ch],PH=F.phase?.[ch],WD=F.width?.[ch],FZ=F.freeze?.[ch],LVF=F.lv?.[ch],PINF=F.pin?.[ch];
   const LIFT_COLS=[[103,232,249],[244,114,182],[251,191,36],[52,211,153]];
   const LGS=P().LIFT_SLOTS.map(([,,lgN],si)=>F[lgN]?.[ch]?[F[lgN][ch],LIFT_COLS[si]]:null).filter(Boolean);
   for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
    const i=c*R+r,o=((r1-r)*w+(c-c0))*4,gain=G[i]*(LVF?1-LVF[i]:1),moved=Math.min(1,Math.abs(D[i])*R/20+Math.abs(X[i])/8);
    let lifted=0,lc=LIFT_COLS[0];for(let li=0;li<LGS.length;li++){const lv=LGS[li][0][i];if(lv>lifted){lifted=lv;lc=LGS[li][1]}}
    const pinned=PINF?PINF[i]:0;
    let cr=0,cg=0,cb=0,a=0;
    let fxv=0,dnv=0;for(const A of FXS)if(A[i]>fxv)fxv=A[i];for(const A of DNS)if(A[i]>dnv)dnv=A[i];
    if(lifted>.02){cr=lc[0];cg=lc[1];cb=lc[2];a=Math.min(1,lifted)*.7}/* crossing lift layers: cyan / magenta / amber / emerald */
    else if(pinned>.02){cr=99;cg=102;cb=241;a=Math.min(1,pinned)*.55}/* pinned protection shield: indigo */
    else if(moved>.02){cr=192;cg=132;cb=252;a=moved*.75}
    else if(fxv>1e-3){cr=251;cg=113;cb=60;a=fxv*.7}
    else if(dnv>1e-3){cr=244;cg=114;cb=208;a=dnv*.7}
    else if(AD&&AD[i]>1e-4){cr=255;cg=196;cb=92;a=Math.min(1,.35+AD[i])*.7}
    else if(gain>1.001){const t=Math.min(1,Math.log2(gain)/2.5);cr=255;cg=226;cb=150;a=t*.6}
    else if(gain<.999){cr=244;cg=63;cb=94;a=(1-gain)*.55}
    else if(BL&&BL[i]){cr=125;cg=211;cb=252;a=Math.abs(BL[i])*.6}
    else if(DG&&DG[i]){const p=DG[i]>0;cr=p?254:146;cg=p?240:94;cb=p?138:62;a=Math.abs(DG[i])*.6}
    else if(SM&&SM[i]){cr=244;cg=114;cb=182;a=SM[i]*.6}
    else if(GT&&GT[i]){cr=148;cg=163;cb=184;a=Math.abs(GT[i])*.6}
    else if(PH&&PH[i]){const p=PH[i]>0;cr=p?45:251;cg=p?212:146;cb=p?191:60;a=Math.abs(PH[i])*.6}
    else if(WD&&WD[i]){const p=WD[i]>0;cr=p?74:226;cg=p?222:232;cb=p?128:240;a=Math.abs(WD[i])*.6}
    else if(FZ&&FZ[i]){cr=224;cg=242;cb=254;a=FZ[i]*.7}
    px[o]=cr;px[o+1]=cg;px[o+2]=cb;px[o+3]=a*255;
   }
   g.putImageData(img,c0,R-1-r1);
  }
  this.requestDraw();
 }
 cachedGeo(force=false){
  const canvas=this.targetCanvas(),parent=canvas?.parentElement;
  if(!canvas)return null;
  const now=performance.now(),g0=this._ovGeo;
  if(!force&&g0&&g0.canvas===canvas&&g0.parent===parent&&g0.rect?.width>0&&g0.rect?.height>0&&now-g0.at<15000){
   return g0;
  }
  if(parent)this.watchOverlayGeometry(canvas,parent);
  const c=canvas.getBoundingClientRect();
  if(!(c&&c.width>0&&c.height>0))return null;
  const p=parent?.getBoundingClientRect?.();
  const sl=parent?.scrollLeft||0,st=parent?.scrollTop||0;
  const ovLeft=p?(c.left-p.left+sl):0,ovTop=p?(c.top-p.top+st):0;
  const g={at:now,canvas,parent,cw:canvas.clientWidth,ch:canvas.clientHeight,sl,st,rect:c,ovLeft,ovTop};
  if(parent)this._ovGeo=g;
  return g;
 }
 ensureOverlay(){
  const canvas=this.targetCanvas(),parent=canvas?.parentElement;if(!parent)return null;
  let el=this.overlay;
  if(!el||!el.isConnected||el.parentElement!==parent){
   if(!el)el=this.overlay=$('canvas',{class:'xwe-paint-overlay','aria-hidden':'true','data-xwe-paint-overlay':'true'});
   parent.classList?.add('xwe-playhead-owner');
   parent.append(el);
   this._ovGeo=null;
  }
  if(el.width!==canvas.width||el.height!==canvas.height){el.width=canvas.width;el.height=canvas.height;this._ovGeo=null}
  const g=this.cachedGeo();if(!g)return null;
  const l=g.ovLeft+'px',t=g.ovTop+'px',w=g.rect.width+'px',h=g.rect.height+'px';
  if(el.style.left!==l)el.style.left=l;
  if(el.style.top!==t)el.style.top=t;
  if(el.style.width!==w)el.style.width=w;
  if(el.style.height!==h)el.style.height=h;
  return {el,rect:g.rect,geo:g};
 }
 watchOverlayGeometry(canvas,parent){
  if(this._ovWatch?.canvas===canvas&&this._ovWatch.parent===parent)return;
  this.unwatchOverlayGeometry();
  const inval=()=>{this._ovGeo=null;this._spriteClipKey='';this._mirrorClipKey='';this._laneLockKey='';this._spriteTf='';this._mirrorTf='';this._laneLockTf='';this.cancelPendingHz()},RO=root.ResizeObserver,ro=RO?new RO(inval):null;
  try{if(canvas&&(typeof Element==='undefined'||canvas instanceof Element))ro?.observe(canvas);if(parent&&(typeof Element==='undefined'||parent instanceof Element))ro?.observe(parent)}catch{}
  root.addEventListener?.('scroll',inval,{passive:true,capture:true});root.addEventListener?.('resize',inval,{passive:true});
  this._ovWatch={canvas,parent,dispose:()=>{try{ro?.disconnect()}catch{}root.removeEventListener?.('scroll',inval,{capture:true});root.removeEventListener?.('resize',inval)}};
 }
 unwatchOverlayGeometry(){try{this._ovWatch?.dispose()}catch{}this._ovWatch=null;this._ovGeo=null}
 /* ---------- vertical scrollbar of the frequency window (right edge of the Loop-Mask spectrum; top = high) ---------- */
 syncScroll(rect){
  const canvas=this.ed.options.detailCanvas,parent=canvas?.parentElement,f=this.fv(),zoomed=f.hi-f.lo<.999;
  const visible=zoomed&&this.spectral()&&!!this.ed.overlay&&this.ed.activeWorkspace!=='scratch';
  if(!visible){if(this.scroll&&this.scroll.style.display!=='none')this.scroll.style.display='none';this._scrollKey='';return}
  if(!parent)return;
  let bar=this.scroll;
  if(!bar||!bar.isConnected){
   bar=this.scroll=$('div',{class:'xwe-freq-scroll','data-xwe-freq-scroll':'true',role:'scrollbar','aria-orientation':'vertical','aria-label':'Frequency window',title:'Frequency window: drag to move it up or down · click above / below to page · wheel moves it'});
   this.thumb=$('div',{class:'xwe-freq-thumb'});bar.append(this.thumb);parent.classList?.add('xwe-playhead-owner');parent.append(bar);
   bar.addEventListener('pointerdown',e=>this.scrollDown(e));
   bar.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const v=this.fv(),step=(v.hi-v.lo)*.12*-Math.sign(e.deltaY||e.deltaX);this.setFreqView(v.lo+step,v.hi+step)},{passive:false});
   this._scrollKey='';
  }
  const c=rect||canvas.getBoundingClientRect();
  const sKey=`${Math.round(c.right)}|${Math.round(c.top)}|${Math.round(c.height)}|${parent.scrollLeft}|${parent.scrollTop}|${f.lo.toFixed(4)}|${f.hi.toFixed(4)}`;
  if(this._scrollKey===sKey&&bar.style.display==='block')return;
  this._scrollKey=sKey;
  const p=parent.getBoundingClientRect();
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
 get onSpecProgress(){return this._onSpecProgress||(this._onSpecProgress=()=>this.requestDraw())}
 requestDraw(){if(this.frame)return;this.frame=root.requestAnimationFrame?.(()=>{this.frame=0;this.draw()})||0}
 /** true while the shown spectrum does not yet carry the current edits: the live picture stands in for it */
 liveNeeded(){
  const s=this.session;if(!s||this.bypassPreview||!this.dirty&&!this.stroke)return false;
  if(this.stroke||s.renderedVersion!==s.version||!s.asset)return true;
  const doc=this.ed.doc,c=this.targetCanvas(),v=this.activeViewport(),sr=doc.sampleRate;
  const pr=SPEC()?.progress(s.asset,{startSec:v.start/sr,durationSec:(v.end-v.start)/sr},c.width,c.height,chansOf(s.asset).length,this.fv());
  return !pr?.complete;/* until the spectrum of the rendered sound is fully computed */
 }
 /** revision-coupled state of the live morph/paint overlay so callers and tests can separate preview mismatch from sampling races */
 livePreviewState(){
  const s=this.session,w=this.warp;
  const active=this.liveNeeded();
  const synced=!!(s&&w&&w.sessionId===s.id&&w.version===s.version&&w.baseComplete);
  return {
   active,
   sessionId:s?s.id:null,
   version:s?s.version:null,
   renderedVersion:s?s.renderedVersion:null,
   warpSessionId:w?w.sessionId:null,
   warpVersion:w?w.version:null,
   baseVersion:w?w.baseVersion:null,
   baseComplete:!!w?.baseComplete,
   synced
  };
 }
 /** the live picture: the original's level image, warped with the same fields the sound gets (gain / dy / dx), plus painted energy,
     dodge / burn and threshold — coloured with the same table */
 liveImage(W,H){
  const s=this.session,doc=this.ed.doc,api=SPEC(),core=P();if(!api||!s?.baseAsset)return null;
  const v=this.activeViewport(),sr=doc.sampleRate,span=Math.max(1,v.end-v.start),range={startSec:v.start/sr,durationSec:span/sr},chs=chansOf(s.baseAsset),f=this.fv();
  const e=api.levels(s.baseAsset,chs,range,W,H,{freqView:f,onProgress:this.onSpecProgress});if(!e)return null;
  const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise',gainDb=this.ed.lastSpectralGain>0?20*Math.log10(this.ed.lastSpectralGain):0;
  /* Gather real wet spectrogram levels for any painted FX brush slot so the user sees the ACTUAL spectral transformation live while painting! */
  const F=this.compositeFields(s);
  const fieldNames=Object.keys(F);
  const fxEntries=fieldNames.filter(n=>n.startsWith('fx:')).map(n=>{
   const slot=n.slice(3),wa=s.wetAssets?.[slot];
   const we=wa?api.levels(wa,chansOf(wa),range,W,H,{freqView:f,onProgress:this.onSpecProgress}):null;
   return {name:n,slot,we};
  });
  const wetSig=fxEntries.map(x=>x.slot+':'+(x.we?.version||0)).join(',');
  const baseComplete=!!e.complete;
  const baseKey=e.version+'|'+(baseComplete?1:0)+'|'+wetSig+'|'+W+'x'+H+'|'+v.start+'-'+v.end+'|'+f.lo+'-'+f.hi+'|'+prof+'|'+gainDb.toFixed(2);
  const key=s.id+'|'+s.version+'|'+baseKey;
  if(this.warp?.key===key){this.warp.renderedVersion=s.renderedVersion;return this.warp}
  const lutKey=e.key+'|'+e.version+'|'+prof+'|'+gainDb.toFixed(2);
  let lut;
  if(this._warpLut?.key===lutKey)lut=this._warpLut.lut;
  else{lut=api.lutFor(e,prof,gainDb);this._warpLut={key:lutKey,lut}}
  const R=core.ROWS,HOP=core.HOP,lay=s.lay,M=lay.frames,lanes=chs.length,laneH=e.laneH,lv=e.levels;
  const x0=Math.max(0,Math.floor((s.a-v.start)/span*W)),x1=Math.min(W,Math.ceil((s.b-v.start)/span*W));if(x1<=x0)return null;
  const rw=x1-x0,rh=lanes*laneH;
  const freshBuf=!this.warpImg||this.warpImg.width!==rw||this.warpImg.height!==rh;
  if(freshBuf){this.warpImg=new ImageData(rw,rh);this.warpPx=new Uint32Array(this.warpImg.data.buffer)}
  const img=this.warpImg,px=this.warpPx,fw=f.hi-f.lo,invFw=1/Math.max(1e-9,fw),invSpanW=W/span,bg=lut[0];
  /* Incremental dirty-column strip during brush strokes: only recompute columns touched since last frame (<1 ms vs 35 ms full redraw). */
  const canIncr=!freshBuf&&this.warp?.sessionId===s.id&&this.warp?.baseKey===baseKey&&this.warp.x0===x0&&this.warp.x1===x1&&this.warp.H===rh&&!!s.liveDirty;
  let ux0=x0,ux1=x1;
  if(canIncr){
   const d=s.liveDirty,fLo=lay.first+core.N/2+(d.c0-1)*HOP,fHi=lay.first+core.N/2+(d.c1+2)*HOP;
   ux0=Math.max(x0,Math.floor((fLo-v.start)/span*W)-2);
   ux1=Math.min(x1,Math.ceil((fHi-v.start)/span*W)+2);
  }
  s.liveDirty=null;
  // A stroke outside this viewport leaves every visible pixel unchanged.
  if(canIncr&&ux1<=ux0){this.warp.key=key;this.warp.version=s.version;this.warp.renderedVersion=s.renderedVersion;this.warp.baseVersion=e.version;this.warp.baseComplete=baseComplete;return this.warp}
  /* Precompute per-y row mapping & painted-energy density once per (laneH, f.lo, f.hi, sr) — zero per-pixel closures or log/pow recomputes */
  const yKey=`${laneH}|${f.lo}|${f.hi}|${sr}`;
  let yt=this._warpYT;
  if(!yt||yt.key!==yKey){
   const uY=new Float32Array(laneH),r0Y=new Int32Array(laneH),r1Y=new Int32Array(laneH),rfY=new Float32Array(laneH),omrfY=new Float32Array(laneH),densY=new Float32Array(laneH);
   const L=Math.log(core.maxHz(sr)/core.MIN_HZ),binHz=sr/core.N;
   for(let y=0;y<laneH;y++){
    const u=f.lo+fw*(1-(y+.5)/laneH),rowF=clamp(u,0,1)*(R-1),r0=rowF|0,r1=Math.min(R-1,r0+1),rf=rowF-r0;
    uY[y]=u;r0Y[y]=r0;r1Y[y]=r1;rfY[y]=rf;omrfY[y]=1-rf;
    densY[y]=.125*Math.sqrt(Math.min(1,(R-1)*binHz/(core.uToHz(u,sr)*L)));
   }
   yt=this._warpYT={key:yKey,uY,r0Y,r1Y,rfY,omrfY,densY};
  }
  const {uY,r0Y,r1Y,rfY,omrfY,densY}=yt;
  /* Hoist per-lane FX & Donor field references ONCE before the pixel loop (zero per-column Object.keys/filter/map allocations). */
  const dnNames=fieldNames.filter(n=>n.startsWith('dn:'));
  const laneFx=Array.from({length:lanes},(_,ln)=>{const ch=Math.min(ln,s.C-1);return fxEntries.map(fx=>({A:F[fx.name][ch],lv:fx.we?.levels||null}))});
  const laneDn=Array.from({length:lanes},(_,ln)=>{const ch=Math.min(ln,s.C-1);return dnNames.map(n=>F[n][ch])});
  const hasAdd=!!F.add,hasDodge=!!F.dodge,hasGate=!!F.gate,hasFx=fxEntries.length>0,hasDn=dnNames.length>0,hasLv=!!F.lv,hasPin=!!F.pin;
  const liftSlots=core.LIFT_SLOTS.filter(([lxN,lyN,lgN])=>F[lgN]&&F[lxN]&&F[lyN]);
  const laneLift=liftSlots.length?Array.from({length:lanes},(_,ln)=>{
   const ch=Math.min(ln,s.C-1);
   return liftSlots.map(([lx,ly,lg])=>({x:F[lx][ch],y:F[ly][ch],gain:F[lg][ch]}));
  }):null;
  const pow10Lvl=this._pow10Lvl||(this._pow10Lvl=(()=>{const t=new Float32Array(256);for(let i=0;i<256;i++)t[i]=Math.pow(10,i/20);return t})());
  const LOG20=20*Math.LOG10E,LOG40=40*Math.LOG10E;
  for(let x=ux0;x<ux1;x++){
   const fpos=v.start+(x+.5)/W*span,colF=(fpos-(lay.first+core.N/2))/HOP,c0=clamp(Math.floor(colF),0,M-1),c1=Math.min(M-1,c0+1),cf=clamp(colF-c0,0,1),tau=core.taper(lay,clamp(Math.round(colF),0,M-1));
   const a=c0*R,b=c1*R,omcf=1-cf,xOff=x-x0;
   for(let ln=0;ln<lanes;ln++){
    const ch=Math.min(ln,s.C-1),G=F.gain[ch],DY=F.dy[ch],DX=F.dx[ch],AD=hasAdd?F.add[ch]:null,DG=hasDodge?F.dodge[ch]:null,GT=hasGate?F.gate[ch]:null,PF=hasPin?F.pin[ch]:null,FXS=laneFx[ln],DNS=laneDn[ln];
    const lnBase=ln*laneH,lifts=laneLift?.[ln];
    for(let y=0;y<laneH;y++){
     const r0=r0Y[y],r1=r1Y[y],rf=rfY[y],omrf=omrfY[y],a0=a+r0,a1=a+r1,b0=b+r0,b1=b+r1;
     const gVal=(G[a0]*omrf+G[a1]*rf)*omcf+(G[b0]*omrf+G[b1]*rf)*cf;
     let dyVal=(DY[a0]*omrf+DY[a1]*rf)*omcf+(DY[b0]*omrf+DY[b1]*rf)*cf;
     let dxVal=(DX[a0]*omrf+DX[a1]*rf)*omcf+(DX[b0]*omrf+DX[b1]*rf)*cf;
     if(PF&&tau>0){const pv=clamp(((PF[a0]*omrf+PF[a1]*rf)*omcf+(PF[b0]*omrf+PF[b1]*rf)*cf)*tau,0,1);if(pv>0){const keep=1-pv;dyVal*=keep;dxVal*=keep}}
     const lvVal=hasLv?((F.lv[ch][a0]*omrf+F.lv[ch][a1]*rf)*omcf+(F.lv[ch][b0]*omrf+F.lv[ch][b1]*rf)*cf):0;
     const gain=(1+(gVal-1)*tau)*(1-lvVal*tau),us=uY[y]-dyVal*tau,fs=fpos-dxVal*tau*HOP;
     const xs=((fs-v.start)*invSpanW)|0,ys=((1-(us-f.lo)*invFw)*laneH)|0;
     let level=0;
     if(xs>=0&&xs<W&&ys>=0&&ys<laneH){level=lv[(lnBase+ys)*W+xs];if(level&&gain!==1)level=gain<=1e-6?0:clamp(Math.round(level+LOG40*Math.log(gain)),1,255)}
     if(tau>0&&level){
      if(DG){const d=((DG[a0]*omrf+DG[a1]*rf)*omcf+(DG[b0]*omrf+DG[b1]*rf)*cf)*tau;if(d)level=clamp(Math.round(level+24*d*clamp((level-100)/140,0,1)),1,255)}
      if(GT){const g=((GT[a0]*omrf+GT[a1]*rf)*omcf+(GT[b0]*omrf+GT[b1]*rf)*cf)*tau;if(g&&level<220-2*(60-50*Math.abs(g)))level=g>0?(g>=.999?0:clamp(Math.round(level+LOG40*Math.log(1-g)),1,255)):clamp(Math.round(level+LOG40*Math.log(1-3*g)),1,255)}
     }
     if(lifts&&tau>0){/* Space-Lift & Cross-Morph: all active carried layers add as power over the background */
      for(let li=0;li<lifts.length;li++){
       const lift=lifts[li],LG=lift.gain,lgv=((LG[a0]*omrf+LG[a1]*rf)*omcf+(LG[b0]*omrf+LG[b1]*rf)*cf)*tau;
       if(lgv>1e-3){const LX=lift.x,LY=lift.y,lxv=((LX[a0]*omrf+LX[a1]*rf)*omcf+(LX[b0]*omrf+LX[b1]*rf)*cf)*tau,lyv=((LY[a0]*omrf+LY[a1]*rf)*omcf+(LY[b0]*omrf+LY[b1]*rf)*cf)*tau;
        const xs2=((fpos-lxv*HOP-v.start)*invSpanW)|0,ys2=((1-(uY[y]-lyv-f.lo)*invFw)*laneH)|0;
        if(xs2>=0&&xs2<W&&ys2>=0&&ys2<laneH){let l2=lv[(lnBase+ys2)*W+xs2];if(l2){l2=l2+LOG40*Math.log(lgv);if(l2>0){const l2i=l2>=255?255:(l2+.5)|0;level=level?clamp(Math.round(LOG20*Math.log(pow10Lvl[level]+pow10Lvl[l2i])),1,255):clamp(l2i,1,255)}}}}
      }
     }
     if(AD&&tau>0){const ad=((AD[a0]*omrf+AD[a1]*rf)*omcf+(AD[b0]*omrf+AD[b1]*rf)*cf)*tau;if(ad>1e-4){const la=2*(LOG20*Math.log(ad*densY[y])+127.5);if(la>0){const lai=la>=255?255:(la+.5)|0;level=level?clamp(Math.round(LOG20*Math.log(pow10Lvl[level]+pow10Lvl[lai])),1,255):clamp(lai,1,255)}}}
     let fxTint=0;
     if(hasFx&&tau>0){
      const pxIdx=(lnBase+y)*W+x;
      for(let fi=0;fi<FXS.length;fi++){
       const fx=FXS[fi],FA=fx.A,fv=Math.min(1,((FA[a0]*omrf+FA[a1]*rf)*omcf+(FA[b0]*omrf+FA[b1]*rf)*cf)*tau);
       if(fv<=1e-3)continue;
       if(fv>fxTint)fxTint=fv;
       if(fx.lv){const wl=fx.lv[pxIdx];level=clamp(Math.round(level+(wl-level)*fv),0,255)}
      }
     }
     let col=level?lut[level]:bg;
     if(fxTint>1e-3){/* subtle warm highlight marking the painted FX region on top of the live wet spectrum */const t=.28*fxTint,r=col&255,g=col>>8&255,b_=col>>16&255;col=(255<<24|Math.round(b_+(60-b_)*t)<<16|Math.round(g+(113-g)*t)<<8|Math.round(r+(251-r)*t))>>>0}
     if(hasDn&&tau>0){let dv=0;for(let di=0;di<DNS.length;di++){const DA=DNS[di],v_=((DA[a0]*omrf+DA[a1]*rf)*omcf+(DA[b0]*omrf+DA[b1]*rf)*cf);if(v_>dv)dv=v_}dv=Math.min(1,dv*tau);
      if(dv>1e-3){/* Donor brush: a pink glow matching the post-render tint */const t=.5*dv,r=col&255,g=col>>8&255,b_=col>>16&255;col=(255<<24|Math.round(b_+(208-b_)*t)<<16|Math.round(g+(114-g)*t)<<8|Math.round(r+(244-r)*t))>>>0}}
     px[(lnBase+y)*rw+xOff]=col;
    }
   }
  }
  const cv=this.warp?.canvas||document.createElement('canvas');
  const sizeChanged=cv.width!==rw||cv.height!==rh;
  if(sizeChanged){cv.width=rw;cv.height=rh;}
  const wctx=cv.getContext('2d');
  if(wctx){
   if(sizeChanged)wctx.putImageData(img,0,0);
   else if(canIncr&&ux1>ux0)wctx.putImageData(img,0,0,ux0-x0,0,ux1-ux0,rh);
   else wctx.putImageData(img,0,0);
  }
  this.warp={key,baseKey,canvas:cv,x0,x1,H:rh,sessionId:s.id,version:s.version,renderedVersion:s.renderedVersion,baseVersion:e.version,baseComplete};return this.warp;
 }
 draw(){
  const ed=this.ed,doc=ed.doc,now=performance.now(),show=this.spectral()&&!!ed.overlay&&!!doc&&(this.painting()||this.dirty||!!this.loupe||this.noticeUntil>now);
  if(!show){if(this.overlay&&this.overlay.style.display!=='none')this.overlay.style.display='none';this._edgeMask=0;this.hideCursorLayer();this.syncScroll(null);return}
  const s=this.session,isRendering=this.dirty&&!this.bypassPreview&&this.needsRender();
  const hasStatic=!!(s||this.noticeUntil>now||isRendering||(this.dirty&&this.bypassPreview)||this.capture||(this.extractLasso&&this.extractLasso.points.length>1)||(this.tool==='donorExtract'&&this.painting()&&this.lastExtractShape)||this.stroke?.tool==='gradient'||this.stroke?.tool==='line'||(this.tool==='partial'&&this.painting())||(RHYTHM_TOOLS.has(this.tool)&&this.painting()&&this.rhythm.mode!=='off')||(this.loupe&&this.hover));
  if(!hasStatic){
   if(this.overlay&&this.overlay.style.display!=='none')this.overlay.style.display='none';
   this._edgeMask=0;
   const g=this.cachedGeo();
   this.syncScroll(g?.rect||null);
   this.updateCursorImmediate(g);
   return;
  }
  const o=this.ensureOverlay();if(!o)return;const {el,rect,geo}=o;if(el.style.display!=='block')el.style.display='block';
  const ctx=el.getContext('2d'),W=el.width,H=el.height,k=W/Math.max(1,rect.width),ky=H/Math.max(1,rect.height),view=this.activeViewport(),span=Math.max(1,view.end-view.start),X=f=>(f-view.start)/span*W;
  ctx.clearRect(0,0,W,H);
  this._edgeMask=0;
  const stereo=doc.channels.length===2,laneH=stereo?H/2:H;
  if(s){
   if(sameAudioDoc(s.doc,doc))s.doc=doc;
   const core=P(),x0=X(s.a),x1=X(s.b),live=this.liveNeeded();
   let liveRect=null;
   if(live){const w=this.liveImage(W,H);if(w){ctx.drawImage(w.canvas,w.x0,0,w.x1-w.x0,Math.min(H,w.H));liveRect=w}}
   /* STAMP-PAD-01: in the Scratchpad the purple selection is painted INTO the canvas: the opaque live picture covered it while painting
      and it popped back with every finished render (a flicker on every stroke). Lay the same tint over the live picture. */
   if(liveRect&&this.isScratch()){const sel=doc.selection;if(sel&&sel.end>sel.start){const mv=ed.maskVertical||{top:0,bottom:1},lx0=Math.max(X(sel.start),liveRect.x0),lx1=Math.min(X(sel.end),liveRect.x1);if(lx1>lx0){ctx.save();ctx.fillStyle='rgba(170,104,237,.26)';ctx.fillRect(lx0,mv.top*H,lx1-lx0,Math.max(1,(mv.bottom-mv.top)*H));ctx.restore()}}}
   if(!live&&!this.bypassPreview){/* after the render the spectrum shows the RESULT; the tint only hints where was painted */
    this.flushVis();
    ctx.save();ctx.globalAlpha=.16;ctx.imageSmoothingEnabled=true;const f=this.fv();
    const cx0=X(s.lay.first+core.N/2-core.HOP/2),cw=X(s.lay.first+core.N/2-core.HOP/2+s.lay.frames*core.HOP)-cx0,R=core.ROWS;
    for(let ch=0;ch<s.C;ch++)if(s.vis[ch]){const sy=(1-f.hi)*(R-1),sh=(f.hi-f.lo)*(R-1);ctx.drawImage(s.vis[ch],0,sy,s.lay.frames,Math.max(1,sh),cx0,ch*laneH,cw,laneH)}
    ctx.restore();
   }
   /* Never draw a competing dashed "second mask" over the spectrum (the purple selection mask is the sole mask).
      Only on long files (> 20 s) with active open strokes inside a partial compute window, show a subtle 2 px bottom rail. */
   if(this.dirty&&!this.bypassPreview&&(s.a>0||s.b<doc.frames)){
    const rx0=clamp(x0,0,W),rx1=clamp(x1,0,W);
    if(rx1>rx0){ctx.save();ctx.fillStyle='rgba(103,232,249,.65)';ctx.fillRect(rx0,H-2*ky,rx1-rx0,2*ky);ctx.restore()}
    const hx=this.hover?(this.hover.x-rect.left)*k:null,near=(this.size*2+24)*k;
    const showL=s.a>0&&x0>=0&&x0<=W&&(this.stroke?.clippedEdge||(hx!=null&&Math.abs(hx-x0)<=near));
    const showR=s.b<doc.frames&&x1>=0&&x1<=W&&(this.stroke?.clippedEdge||(hx!=null&&Math.abs(hx-x1)<=near));
    this._edgeMask=(showL?1:0)|(showR?2:0);
    if(showL||showR){
     ctx.save();ctx.strokeStyle='rgba(103,232,249,.42)';ctx.lineWidth=1*k;ctx.setLineDash([4*k,4*k]);
     ctx.beginPath();
     if(showL){ctx.moveTo(x0,0);ctx.lineTo(x0,H)}
     if(showR){ctx.moveTo(x1,0);ctx.lineTo(x1,H)}
     ctx.stroke();ctx.restore();
    }
   }
   /* Keep the purple selection mask / yellow caret / split markers visibly drawn on top of opaque liveImage pixels! */
   if(liveRect&&!this.isScratch()&&typeof ed.drawEditOverlay==='function'){
    ctx.save();ctx.beginPath();ctx.rect(liveRect.x0,0,liveRect.x1-liveRect.x0,H);ctx.clip();
    ed.drawEditOverlay(ctx,{startSec:view.start/doc.sampleRate,durationSec:span/doc.sampleRate},W,H);
    ctx.restore();
   }
   if(live&&!this.stroke&&s.asset&&s.renderedVersion===s.version){
    /* Event-driven handoff: subscribe to the rendered asset's spectrogram progress instead of spinning 60 fps RAF. */
    SPEC()?.levels(s.asset,chansOf(s.asset),{startSec:view.start/doc.sampleRate,durationSec:span/doc.sampleRate},W,H,{freqView:this.fv(),onProgress:this.onSpecProgress});
   }
  }
  this.syncScroll(rect);
  if(this.noticeUntil>now){
   ctx.save();ctx.font=`600 ${11*k}px system-ui`;const tw=ctx.measureText(this.noticeText).width,px=10*k,py=6*k,x=48*k,y=H-(11*k+py*2)-8*k;/* bottom left: the brush works mostly higher up */
   ctx.fillStyle='rgba(2,6,23,.88)';ctx.strokeStyle='rgba(103,232,249,.8)';ctx.lineWidth=1*k;ctx.beginPath();ctx.roundRect?.(x,y,tw+px*2,11*k+py*2,5*k);ctx.fill();ctx.stroke();
   ctx.fillStyle='#e0f7ff';ctx.textBaseline='top';ctx.fillText(this.noticeText,x+px,y+py);ctx.restore();
  }
  if(isRendering){
   const t=(now%1100)/1100;ctx.fillStyle='rgba(103,232,249,.9)';ctx.fillRect(t*W*1.3-W*.3,H-2*ky,W*.3,2*ky);
   ctx.save();ctx.font=`600 ${10*k}px system-ui`;
   const label='Rendering audio…',padX=8*k,padY=4*k,dotR=3*k,tw=ctx.measureText(label).width,bw=tw+padX*2+dotR*2+6*k,bh=12*k+padY*2;
   const bx=Math.max(8*k,W-bw-10*k),by=8*ky;
   ctx.fillStyle='rgba(7,12,24,.90)';ctx.strokeStyle='rgba(34,211,238,.82)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   const pulse=.45+.55*Math.sin(t*TAU);
   ctx.fillStyle=`rgba(34,211,238,${pulse.toFixed(2)})`;ctx.beginPath();ctx.arc(bx+padX+dotR,by+bh/2,dotR,0,TAU);ctx.fill();
   ctx.fillStyle='#cffafe';ctx.textBaseline='middle';ctx.fillText(label,bx+padX+dotR*2+6*k,by+bh/2+.5*k);
   ctx.restore();
   if(!this._progDrawTimer)this._progDrawTimer=root.setTimeout(()=>{this._progDrawTimer=0;if(this.dirty&&!this.bypassPreview&&this.needsRender())this.requestDraw()},66);
  }else if(this.dirty&&this.bypassPreview){
   ctx.save();ctx.font=`600 ${10*k}px system-ui`;
   const label='A/B · Original audio (edits bypassed)',padX=8*k,padY=4*k,tw=ctx.measureText(label).width,bw=tw+padX*2,bh=12*k+padY*2;
   const bx=Math.max(8*k,W-bw-10*k),by=8*ky;
   ctx.fillStyle='rgba(24,16,6,.90)';ctx.strokeStyle='rgba(251,191,36,.85)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   ctx.fillStyle='#fef3c7';ctx.textBaseline='middle';ctx.fillText(label,bx+padX,by+bh/2+.5*k);
   ctx.restore();
  }
  if(this.capture){/* capture rectangle (Stamp / Timbre / DNA Extract Box) */
   const c=this.capture,isDNA=this.tool==='donorExtract'||this.tool==='donor',isCut=!isDNA&&!!(c.alt||this.stampCut),soft=isDNA?clamp(this.extractSoft,0,1):(this.tool==='stamp'?clamp(this.stampSoft,0,1):0);
   ctx.save();
   ctx.strokeStyle=isCut?'rgba(244,63,94,.95)':(isDNA?'rgba(244,114,208,.96)':'rgba(103,232,249,.95)');
   ctx.fillStyle=isCut?'rgba(244,63,94,.12)':(isDNA?'rgba(244,114,208,.12)':'rgba(103,232,249,.1)');
   ctx.lineWidth=1.5*k;ctx.setLineDash([6*k,3*k]);
   const rx=(Math.min(c.x0,c.x1)-rect.left)*k,ry=(Math.min(c.y0,c.y1)-rect.top)*ky,rw=Math.abs(c.x1-c.x0)*k,rh=Math.abs(c.y1-c.y0)*ky;ctx.fillRect(rx,ry,rw,rh);ctx.strokeRect(rx,ry,rw,rh);
   if(soft>.01&&soft<.99&&rw>6*k&&rh>6*ky){const ix=rw*soft*.35,iy=rh*soft*.35;ctx.strokeStyle=isDNA?'rgba(103,232,249,.75)':ctx.strokeStyle;ctx.setLineDash([2*k,3*k]);ctx.globalAlpha=.65;ctx.strokeRect(rx+ix,ry+iy,rw-2*ix,rh-2*iy);ctx.globalAlpha=1}
   ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle=isDNA?'#fbcfe8':'#e0f7ff';ctx.textBaseline='bottom';
   let label=(isCut?'capture + cut out':(isDNA?'extract timbre':'capture'))+(soft>.01?' · soft '+Math.round(soft*100)+' %':'');
   if(isDNA&&doc){
    const core=P(),ga=this.geometry(c.x0,c.y0,c.lane,rect),gb=this.geometry(c.x1,c.y1,c.lane,rect),dur=Math.abs(gb.frame-ga.frame)/doc.sampleRate;
    const fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'';
    label=`extract timbre · ${dur.toFixed(2)}s · ${fmt(core.uToHz(Math.min(ga.u,gb.u),doc.sampleRate))}–${fmt(core.uToHz(Math.max(ga.u,gb.u),doc.sampleRate))} Hz${soft>.01?' · soft '+Math.round(soft*100)+'%':''}`;
   }
   ctx.fillText(label,rx,Math.max(12*ky,ry-3*k));ctx.restore();
  }
  if(this.extractLasso&&this.extractLasso.points.length>1){/* live DNA Extract freehand lasso polygon */
   const pts=this.extractLasso.points,core=P(),sr=doc.sampleRate;
   let minX=Infinity,minY=Infinity,f0=Infinity,f1=-Infinity,u0=1,u1=0;
   ctx.save();
   ctx.beginPath();
   for(let i=0;i<pts.length;i++){
    const px=(pts[i].x-rect.left)*k,py=(pts[i].y-rect.top)*ky;
    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    if(px<minX)minX=px;if(py<minY)minY=py;
    if(pts[i].frame<f0)f0=pts[i].frame;if(pts[i].frame>f1)f1=pts[i].frame;
    if(pts[i].u<u0)u0=pts[i].u;if(pts[i].u>u1)u1=pts[i].u;
   }
   ctx.closePath();
   ctx.fillStyle='rgba(244,114,208,.15)';ctx.fill();
   ctx.strokeStyle='rgba(2,6,23,.85)';ctx.lineWidth=3.2*k;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
   ctx.strokeStyle='rgba(103,232,249,.95)';ctx.lineWidth=1.6*k;ctx.setLineDash([6*k,3*k]);ctx.stroke();
   /* closing dotted segment from live cursor back to start anchor */
   const p0=pts[0],pN=pts[pts.length-1];
   ctx.setLineDash([2*k,3*k]);ctx.strokeStyle='rgba(244,114,208,.9)';ctx.lineWidth=1.3*k;
   ctx.beginPath();ctx.moveTo((pN.x-rect.left)*k,(pN.y-rect.top)*ky);ctx.lineTo((p0.x-rect.left)*k,(p0.y-rect.top)*ky);ctx.stroke();
   ctx.setLineDash([]);ctx.fillStyle='#67e8f9';ctx.beginPath();ctx.arc((p0.x-rect.left)*k,(p0.y-rect.top)*ky,3.2*k,0,TAU);ctx.fill();
   const dur=(f1-f0)/sr,fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'';
   const lbl=`lasso · ${dur.toFixed(2)}s · ${fmt(core.uToHz(u0,sr))}–${fmt(core.uToHz(u1,sr))} Hz${this.extractSoft>.01?' · soft '+Math.round(this.extractSoft*100)+'%':''}`;
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fbcfe8';ctx.textBaseline='bottom';
   ctx.fillText(lbl,Math.max(6*k,minX),Math.max(13*ky,minY-4*ky));
   ctx.restore();
  }else if(this.tool==='donorExtract'&&this.painting()&&this.lastExtractShape&&!this.capture){/* subtle confirmation outline of the last extracted region (tracks zoom/scroll) */
   const sh=this.lastExtractShape,f=this.fv(),fw=Math.max(1e-6,f.hi-f.lo),ln=stereo?clamp(sh.lane??0,0,1):0,yOfU=u=>(ln+(1-(u-f.lo)/fw))*laneH;
   ctx.save();
   ctx.fillStyle='rgba(103,232,249,.09)';ctx.strokeStyle='rgba(244,114,208,.82)';ctx.lineWidth=1.4*k;ctx.setLineDash([5*k,3*k]);
   let lx=0,ly=0;
   if(sh.kind==='lasso'&&sh.points?.length>2){
    ctx.beginPath();
    let minX=Infinity,minY=Infinity;
    for(let i=0;i<sh.points.length;i++){
     const px=X(sh.points[i].frame),py=yOfU(sh.points[i].u);
     if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
     if(px<minX)minX=px;if(py<minY)minY=py;
    }
    ctx.closePath();ctx.fill();ctx.stroke();
    lx=minX;ly=minY;
   }else{
    const rx0=X(sh.f0),rx1=X(sh.f1),ry0=yOfU(sh.u1),ry1=yOfU(sh.u0);
    ctx.fillRect(rx0,ry0,rx1-rx0,ry1-ry0);ctx.strokeRect(rx0,ry0,rx1-rx0,ry1-ry0);
    lx=rx0;ly=ry0;
   }
   ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#a5f3fc';ctx.textBaseline='bottom';
   ctx.fillText(`✓ ${sh.name}`,clamp(lx,6*k,W-160*k),Math.max(13*ky,ly-3*ky));
   ctx.restore();
  }
  if(this.stroke?.tool==='gradient'){/* the gradient under construction: its corridor, brightening towards B, clipped truthfully to the active stereo lane */
   const st=this.stroke;let ax=(st.start.x-rect.left)*k,ay=(st.start.y-rect.top)*ky,bx=(st.last.x-rect.left)*k,by=(st.last.y-rect.top)*ky;
   if(st.shift){if(Math.abs(bx-ax)>=Math.abs(by-ay))by=ay;else bx=ax}
   const L=Math.hypot(bx-ax,by-ay);if(L>2){ctx.save();if(stereo){ctx.beginPath();ctx.rect(0,st.lane*laneH,W,laneH);ctx.clip()}ctx.translate(ax,ay);ctx.rotate(Math.atan2(by-ay,bx-ax));const h=this.size*ky,gr=ctx.createLinearGradient(0,0,L,0);
    for(let i=0;i<=10;i++){const t=i/10;gr.addColorStop(t,`rgba(250,204,21,${(.32*this.tipKern(1-(st.alt?1-t:t))).toFixed(3)})`)}
    ctx.fillStyle=gr;ctx.fillRect(0,-h,L,2*h);ctx.strokeStyle='rgba(250,204,21,.9)';ctx.setLineDash([5*k,3*k]);ctx.lineWidth=1.2*k;ctx.strokeRect(0,-h,L,2*h);ctx.setLineDash([]);
    ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fde68a';ctx.textBaseline='bottom';ctx.fillText((st.alt?'falls':'rises')+' · '+(this.gradSelect?.selectedOptions?.[0]?.textContent||this.gradTool),0,-h-3*k);ctx.restore()}
  }
  if(this.stroke?.tool==='line'){/* the line under construction, clipped truthfully to the active stereo lane */
   const st=this.stroke,ax=(st.start.x-rect.left)*k,ay=(st.start.y-rect.top)*ky,bx=(st.last.x-rect.left)*k,by=st.shift?ay:(st.last.y-rect.top)*ky;
   const col=st.alt?'rgba(244,63,94,.95)':'rgba(255,214,130,.95)';
   ctx.save();if(stereo){ctx.beginPath();ctx.rect(0,st.lane*laneH,W,laneH);ctx.clip()}
   ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);
   ctx.strokeStyle='rgba(0,0,0,.8)';ctx.lineWidth=4*k;ctx.stroke();
   ctx.strokeStyle=col;ctx.lineWidth=2*k;ctx.stroke();
   ctx.fillStyle=col;for(const [x,y] of [[ax,ay],[bx,by]]){ctx.beginPath();ctx.arc(x,y,3*k,0,TAU);ctx.fill()}ctx.restore();
  }
  if(this.tool==='partial'&&this.painting()){if(this.hover&&!this._partialDragging)this.syncPartialHover(rect);this.drawTracks(ctx,W,H,k)}
  if(this.tool==='donor'&&this.painting()&&this.session&&this.donors.get(this.donorSlot)?.follow!==false)this.drawVoices(ctx,W,H,k,rect);
  if(RHYTHM_TOOLS.has(this.tool)&&this.painting()&&this.rhythm.mode!=='off')this.drawRhythm(ctx,W,H,k);
  if(this.loupe&&this.hover){/* the region the loupe plays */
   const lp=this.loupe,core=P(),f=this.fv(),g=this.geometry(this.hover.x,this.hover.y,null,rect),sr=doc.sampleRate,laneTop=g.lane*g.laneH*ky,laneBot=(g.lane+1)*g.laneH*ky;
   const uh=u=>clamp((g.lane*g.laneH+(1-(u-f.lo)/(f.hi-f.lo))*g.laneH)*ky,laneTop,laneBot);
   const full=(lp.oct||this.loupeOct)>=LOUPE_OCT_MAX-.05;
   const y0=full?laneTop:uh(core.hzToU(lp.fHi||lp.hz,sr)),y1=full?laneBot:uh(core.hzToU(lp.fLo||lp.hz,sr));
   const x0=X(lp.a),x1=X(lp.b);ctx.save();ctx.fillStyle='rgba(250,204,21,.10)';ctx.strokeStyle='rgba(250,204,21,.85)';ctx.lineWidth=1.2*k;ctx.setLineDash([3*k,3*k]);ctx.fillRect(x0,y0,x1-x0,Math.max(4*ky,y1-y0));ctx.strokeRect(x0,y0,x1-x0,Math.max(4*ky,y1-y0));
   ctx.setLineDash([]);ctx.font=`600 ${9*k}px system-ui`;ctx.fillStyle='#fde68a';ctx.textBaseline='bottom';
   const msLbl=this.loupeMs>=1000?(this.loupeMs/1000).toFixed(1)+'s':this.loupeMs+'ms',octLbl=full?'Full':(lp.oct||this.loupeOct).toFixed(1)+' oct';
   ctx.fillText(`listening · ${msLbl} · ${octLbl}`,x0+2*k,Math.max(laneTop+11*k,y0-2*k));ctx.restore();
  }
  this.updateCursorImmediate(geo,!this.stroke);
 }
 usesFastSprite(tool=this.tool){return FAST_SPRITE_TOOLS.has(tool)}
 clearHwCursor(extraCanvas=null){
  const clearEl=el=>{
   const st=el&&el.style;if(!st)return;
   if(typeof st.removeProperty==='function')st.removeProperty('cursor');
   else st.cursor='';
  };
  if(this._hwCursorTarget){clearEl(this._hwCursorTarget);this._hwCursorTarget=null;this._hwCursorKey=''}
  if(extraCanvas&&extraCanvas!==this._hwCursorTarget)clearEl(extraCanvas);
 }
 applyHwCursor(canvas,cssVal,key){
  if(!canvas||!cssVal)return;
  if(this._hwCursorTarget&&this._hwCursorTarget!==canvas)this.clearHwCursor();
  if(this._hwCursorTarget===canvas&&this._hwCursorKey===key)return;
  const st=canvas.style;if(!st)return;
  if(typeof st.setProperty==='function')st.setProperty('cursor',cssVal,'important');
  else st.cursor=cssVal;
  this._hwCursorTarget=canvas;
  this._hwCursorKey=key;
 }
 buildHwCursorCss(info,tool){
  if(!info||info.isLens||!this.spriteEl)return '';
  const cssSize=info.pad*2;
  if(!(cssSize>=8&&cssSize<=124))return '';
  const isStar=tool==='morph'&&info.cm&&info.cm!=='off';
  const cacheKey=`${this._spriteKey}|${isStar?1:0}`;
  if(!this._hwCursorCache)this._hwCursorCache=new Map();
  if(this._hwCursorCache.has(cacheKey))return this._hwCursorCache.get(cacheKey);
  try{
   let cv=this._hwCursorCanvas;
   if(!cv)cv=this._hwCursorCanvas=document.createElement('canvas');
   if(typeof cv.toDataURL!=='function')return '';
   if(cv.width!==cssSize||cv.height!==cssSize){cv.width=cssSize;cv.height=cssSize}
   const ctx=cv.getContext('2d');if(!ctx)return '';
   ctx.clearRect(0,0,cssSize,cssSize);
   ctx.imageSmoothingEnabled=true;
   ctx.drawImage(this.spriteEl,0,0,this.spriteEl.width,this.spriteEl.height,0,0,cssSize,cssSize);
   if(!isStar){
    /* Preserve crisp pinpoint center cross since hardware cursor replaces OS crosshair */
    const c=info.pad;
    ctx.save();
    ctx.beginPath();ctx.moveTo(c-4,c);ctx.lineTo(c+4,c);ctx.moveTo(c,c-4);ctx.lineTo(c,c+4);
    ctx.strokeStyle='rgba(2,6,23,.65)';ctx.lineWidth=2.2;ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1;ctx.stroke();
    ctx.restore();
   }
   const url=cv.toDataURL('image/png');
   if(!url||!url.startsWith('data:image/png'))return '';
   const css=`url("${url}") ${info.pad} ${info.pad}, ${isStar?'none':'crosshair'}`;
   if(this._hwCursorCache.size>=64){const first=this._hwCursorCache.keys().next().value;this._hwCursorCache.delete(first)}
   this._hwCursorCache.set(cacheKey,css);
   return css;
  }catch{return ''}
 }
 cancelPendingHz(){
  if(this._hzFrame){root.cancelAnimationFrame?.(this._hzFrame);this._hzFrame=0}
  this._hzPending=null;this._hzTf='';this._hzCtxKey='';
 }
 flushPendingHz(){
  const p=this._hzPending;this._hzPending=null;
  if(!p||!this.hzBadgeEl)return;
  if(this._hzTxt!==p.txt){this._hzTxt=p.txt;this.hzBadgeEl.textContent=p.txt}
  if(this.hzBadgeEl.style.display!=='block')this.hzBadgeEl.style.display='block';
  if(this._hzTf!==p.tf){this._hzTf=p.tf;this.hzBadgeEl.style.transform=p.tf}
 }
 hideFastSprites(){
  this.clearHwCursor();
  this.cancelPendingHz();
  if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
  this._lensState=null;this._lensDrawnKey='';
  this._spriteTf='';this._mirrorTf='';
  if(this.spriteClip&&this.spriteClip.style.display!=='none')this.spriteClip.style.display='none';
  if(this.mirrorClip&&this.mirrorClip.style.display!=='none')this.mirrorClip.style.display='none';
  if(this.hzBadgeEl&&this.hzBadgeEl.style.display!=='none')this.hzBadgeEl.style.display='none';
 }
 hideCursorOverlay(){
  if(this._curFrame){root.cancelAnimationFrame?.(this._curFrame);this._curFrame=0}
  if(this.cursorOverlay&&this.cursorOverlay.style.display!=='none'){
   this.cursorOverlay.style.display='none';
   try{const c=this.cursorOverlay.getContext('2d');if(c)c.clearRect(0,0,this.cursorOverlay.width,this.cursorOverlay.height)}catch{}
  }
 }
 hideLaneLock(){
  this._laneLockTf='';
  if(this.laneLockEl&&this.laneLockEl.style.display!=='none')this.laneLockEl.style.display='none';
 }
 hideCursorLayer(){
  this.hideFastSprites();
  this.hideCursorOverlay();
  this.hideLaneLock();
 }
 ensureSpriteLayers(parent){
  if(!this.spriteClip){
   this.spriteClip=$('div',{class:'xwe-paint-cursor-clip','aria-hidden':'true','data-xwe-paint-cursor-clip':'true'});
   this.spriteEl=$('canvas',{class:'xwe-paint-cursor-sprite','aria-hidden':'true','data-xwe-paint-cursor-sprite':'true'});
   this.spriteClip.append(this.spriteEl);
  }
  if(!this.spriteClip.isConnected||this.spriteClip.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');
   parent.append(this.spriteClip);
   this._spriteClipKey='';
  }
  if(!this.hzBadgeEl)this.hzBadgeEl=$('div',{class:'xwe-paint-cursor-hz','aria-hidden':'true','data-xwe-paint-cursor-hz':'true'});
  if(!this.hzBadgeEl.isConnected||this.hzBadgeEl.parentElement!==parent)parent.append(this.hzBadgeEl);
 }
 ensureMirrorLayers(parent){
  if(!this.mirrorClip){
   this.mirrorClip=$('div',{class:'xwe-paint-cursor-clip','aria-hidden':'true','data-xwe-paint-mirror-clip':'true'});
   this.mirrorSpriteEl=$('canvas',{class:'xwe-paint-cursor-sprite','aria-hidden':'true','data-xwe-paint-mirror-sprite':'true'});
   this.mirrorClip.append(this.mirrorSpriteEl);
  }
  if(!this.mirrorClip.isConnected||this.mirrorClip.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');
   parent.append(this.mirrorClip);
   this._mirrorClipKey='';
  }
 }
 ensureCursorOverlay(geo){
  const canvas=geo.canvas,parent=geo.parent;if(!parent)return null;
  let el=this.cursorOverlay;
  if(!el||!el.isConnected||el.parentElement!==parent){
   if(!el)el=this.cursorOverlay=$('canvas',{class:'xwe-paint-cursor-overlay','aria-hidden':'true','data-xwe-paint-cursor-overlay':'true'});
   parent.classList?.add('xwe-playhead-owner');
   parent.append(el);
  }
  if(el.width!==canvas.width||el.height!==canvas.height){el.width=canvas.width;el.height=canvas.height}
  const l=geo.ovLeft+'px',t=geo.ovTop+'px',w=geo.rect.width+'px',h=geo.rect.height+'px';
  if(el.style.left!==l)el.style.left=l;
  if(el.style.top!==t)el.style.top=t;
  if(el.style.width!==w)el.style.width=w;
  if(el.style.height!==h)el.style.height=h;
  return el;
 }
 traceChaosStar(ctx,hx,hy,srx,sry){
  const starRay=(ang,tip,neck,bR,bW,sw,base,tcR,tcW)=>{
   const c=Math.cos(ang),s=Math.sin(ang),ucR=neck+(tip-neck)*.08,ucW=sw*1.4;
   const X=(x,y)=>hx+(x*c-y*s)*srx,Y=(x,y)=>hy+(x*s+y*c)*sry;
   ctx.moveTo(X(base,-sw),Y(base,-sw));ctx.lineTo(X(neck,-sw),Y(neck,-sw));
   ctx.quadraticCurveTo(X(ucR,-ucW),Y(ucR,-ucW),X(bR,-bW),Y(bR,-bW));
   ctx.quadraticCurveTo(X(tcR,-tcW),Y(tcR,-tcW),X(tip,0),Y(tip,0));
   ctx.quadraticCurveTo(X(tcR,tcW),Y(tcR,tcW),X(bR,bW),Y(bR,bW));
   ctx.quadraticCurveTo(X(ucR,ucW),Y(ucR,ucW),X(neck,sw),Y(neck,sw));
   ctx.lineTo(X(base,sw),Y(base,sw));ctx.closePath();
  };
  ctx.beginPath();
  for(let i=0;i<4;i++){
   const ca=i*Math.PI/2,da=ca+Math.PI/4;
   starRay(ca,1,.58,.53,.20,.052,.14,.74,.072);
   starRay(da,.81,.47,.425,.158,.044,.13,.60,.055);
  }
  ctx.moveTo(hx,hy-.22*sry);ctx.lineTo(hx+.22*srx,hy);ctx.lineTo(hx,hy+.22*sry);ctx.lineTo(hx-.22*srx,hy);ctx.closePath();
 }
 /* Pure GPU-to-GPU live lens for Morph Chaos Star ('complement' & 'negative'):
    blits only the tiny star-sized patch from the spectrogram (+ live warp overlay when active)
    and applies W3C canvas blend modes ('difference' + 'luminosity') directly on GPU —
    ZERO getImageData() stalls, ZERO shadowBlur, ZERO stacking-context mix-blend-mode breakage. */
 drawChaosStarLens(ctx,hx,hy,srx,sry,cm,lensSrc){
  const srcCanvas=lensSrc?.canvas,rect=lensSrc?.rect;
  if(!srcCanvas||!rect||!(srcCanvas.width>0&&srcCanvas.height>0&&rect.width>0&&rect.height>0))return false;
  const lw=Math.max(4,Math.ceil(srx*2)),lh=Math.max(4,Math.ceil(sry*2));
  let lens=this._starLensCanvas;
  if(!lens)lens=this._starLensCanvas=document.createElement('canvas');
  if(lens.width!==lw||lens.height!==lh){lens.width=lw;lens.height=lh}
  const lctx=lens.getContext('2d');if(!lctx)return false;
  const cw=srcCanvas.width,ch=srcCanvas.height;
  const sk=cw/rect.width,sky=ch/rect.height;
  const dprX=lensSrc.dprX||lensSrc.dpr||1,dprY=lensSrc.dprY||lensSrc.dpr||1;
  const halfCssX=srx/dprX,halfCssY=sry/dprY;
  const sx0=(lensSrc.cx-halfCssX)*sk,sy0=(lensSrc.cy-halfCssY)*sky;
  const sw0=(halfCssX*2)*sk,sh0=(halfCssY*2)*sky;
  if(!(sw0>1e-3&&sh0>1e-3))return false;
  const x0=clamp(sx0,0,cw),y0=clamp(sy0,0,ch);
  const x1=clamp(sx0+sw0,0,cw),y1=clamp(sy0+sh0,0,ch);
  const sw=x1-x0,sh=y1-y0;
  const dx=((x0-sx0)/sw0)*lw,dy=((y0-sy0)/sh0)*lh;
  const dw=(sw/sw0)*lw,dh=(sh/sh0)*lh;
  const liveOv=lensSrc.overlay&&lensSrc.overlay.style?.display==='block'&&lensSrc.overlay.width===cw&&lensSrc.overlay.height===ch?lensSrc.overlay:null;
  if(cm==='complement'){
   const isLinuxDesktop=Boolean(root.__XenDesktop?.isDesktop)&&root.__XenDesktop?.shell!=='chromium'&&/Linux/i.test((root.navigator&&(root.navigator.platform||root.navigator.userAgent))||'');
   if(isLinuxDesktop)return false;
   /* Single-read GPU patch: copy srcCanvas (+ liveOv) ONCE into tiny local _starPatchCanvas,
      so WebKitGTK never reads the large spectrogram canvas twice per frame. */
   let patch=this._starPatchCanvas;
   if(!patch)patch=this._starPatchCanvas=document.createElement('canvas');
   if(patch.width!==lw||patch.height!==lh){patch.width=lw;patch.height=lh}
   const pctx=patch.getContext('2d');if(!pctx)return false;
   pctx.save();
   pctx.globalCompositeOperation='source-over';
   pctx.fillStyle='#050a14';
   pctx.fillRect(0,0,lw,lh);
   if(sw>0&&sh>0&&dw>0&&dh>0){
    pctx.drawImage(srcCanvas,x0,y0,sw,sh,dx,dy,dw,dh);
    if(liveOv)pctx.drawImage(liveOv,x0,y0,sw,sh,dx,dy,dw,dh);
   }
   pctx.restore();
   lctx.save();
   lctx.globalCompositeOperation='source-over';
   lctx.drawImage(patch,0,0);
   lctx.globalCompositeOperation='difference';
   lctx.fillStyle='#ffffff';
   lctx.fillRect(0,0,lw,lh);
   /* Restore exact original spectrogram luminance from tiny local patch: light stays light, dark stays dark */
   lctx.globalCompositeOperation='luminosity';
   lctx.drawImage(patch,0,0);
   lctx.globalCompositeOperation='source-over';
   lctx.restore();
  }else{
   lctx.save();
   lctx.globalCompositeOperation='source-over';
   lctx.fillStyle='#050a14';
   lctx.fillRect(0,0,lw,lh);
   if(sw>0&&sh>0&&dw>0&&dh>0){
    lctx.drawImage(srcCanvas,x0,y0,sw,sh,dx,dy,dw,dh);
    if(liveOv)lctx.drawImage(liveOv,x0,y0,sw,sh,dx,dy,dw,dh);
   }
   /* Exact 180° RGB inversion: true photographic negative */
   lctx.globalCompositeOperation='difference';
   lctx.fillStyle='#ffffff';
   lctx.fillRect(0,0,lw,lh);
   lctx.globalCompositeOperation='source-over';
   lctx.restore();
  }
  ctx.save();
  this.traceChaosStar(ctx,hx,hy,srx,sry);
  ctx.clip();
  ctx.drawImage(lens,hx-srx,hy-sry,srx*2,sry*2);
  ctx.restore();
  return true;
 }
 drawChaosStarTo(ctx,hx,hy,srx,sry,k,cm,prof,lensSrc=null){
  const [pr,pg,pb]=spectralStopRgb(prof,.72),[hr,hg,hb]=spectralStopRgb(prof,.88);
  const [cr,cg,cb]=compRgb(pr,pg,pb);
  const lw=Math.min(1.15*k,Math.max(.75*k,srx*.045));
  ctx.save();
  if(cm==='complement'||cm==='negative'){
   const drewLens=lensSrc?this.drawChaosStarLens(ctx,hx,hy,srx,sry,cm,lensSrc):false;
   if(!drewLens){
    this.traceChaosStar(ctx,hx,hy,srx,sry);
    ctx.fillStyle=cm==='negative'?'rgba(255,255,255,.18)':`rgba(${cr},${cg},${cb},.22)`;
    ctx.fill();
   }
  }else if(cm==='same'){
   this.traceChaosStar(ctx,hx,hy,srx,sry);
   const gRad=ctx.createRadialGradient(hx,hy,0,hx,hy,Math.max(srx,sry));
   gRad.addColorStop(0,`rgba(${hr},${hg},${hb},.20)`);
   gRad.addColorStop(1,`rgba(${pr},${pg},${pb},.30)`);
   ctx.fillStyle=gRad;ctx.fill();
  }
  /* Delicate crisp Chaos Star silhouette (preserves fine barbed rays & center diamond without chunky borders or center dots) */
  this.traceChaosStar(ctx,hx,hy,srx,sry);
  ctx.lineJoin='miter';ctx.miterLimit=6;
  ctx.lineWidth=lw+.65*k;ctx.strokeStyle='rgba(2,6,23,.40)';ctx.stroke();
  ctx.lineWidth=lw;
  ctx.strokeStyle=cm==='complement'?`rgba(${cr},${cg},${cb},.88)`:cm==='same'?`rgba(${hr},${hg},${hb},.90)`:cm==='negative'?'rgba(255,255,255,.72)':'rgba(255,255,255,.90)';
  ctx.stroke();
  ctx.restore();
 }
 renderCursorSprite(tool,k,ky){
  const dpr=Math.min(2,Math.max(1,Math.round((root.devicePixelRatio||k||1)*4)/4));
  const sz=Math.max(4,this.size||16);
  const isTip=TIP_TOOLS.has(tool),air=isTip&&this.flow<1;
  const m=tool==='morph'?this.morphMode:'',ax=tool==='morph'?(this.hover?.shift?'vert':(this.morphAxis||'free')):'';
  const cm=tool==='morph'&&m==='push'&&ax==='free'?(this.morphCursor||'complement'):'';
  const isLens=cm==='complement'||cm==='negative';
  const prof=cm?root.__XenWaveUIW01?.spectralProfile?.()||'turquoise':'';
  const tipKey=isTip?`${this.hardness.toFixed(3)}|${this.profile}|${this.profile==='custom'?this.curve.map(v=>v.toFixed(2)).join(','):''}|${this.roundness.toFixed(3)}|${this.angle}|${air?1:0}`:(this.hardness<.95&&tool!=='spray'?this.hardness.toFixed(3):'1');
  const key=`${tool}|${sz}|${dpr}|${tipKey}|${m}|${ax}|${cm}|${prof}`;
  const pad=Math.ceil(sz+(air?7:4))+4;
  if(this._spriteKey===key&&this._spriteInfo&&this._spriteInfo.pad===pad)return {...this._spriteInfo,rebuilt:false};
  this._spriteKey=key;
  const cssSize=pad*2,bw=Math.max(8,Math.ceil(cssSize*dpr)),bh=bw;
  const el=this.spriteEl;
  if(el.width!==bw||el.height!==bh){el.width=bw;el.height=bh}
  const cssPx=cssSize+'px';
  if(el.style.width!==cssPx)el.style.width=cssPx;
  if(el.style.height!==cssPx)el.style.height=cssPx;
  if(el.style.mixBlendMode!=='')el.style.mixBlendMode='';
  /* For live-lens Chaos Star modes ('complement'/'negative'), cache the outer brush ring on a tiny
     offscreen base canvas so each lens update only copies the ring + blits the tiny star patch. */
  let targetEl=el;
  if(isLens){
   if(!this._spriteBaseEl)this._spriteBaseEl=document.createElement('canvas');
   if(this._spriteBaseEl.width!==bw||this._spriteBaseEl.height!==bh){this._spriteBaseEl.width=bw;this._spriteBaseEl.height=bh}
   targetEl=this._spriteBaseEl;
  }
  const ctx=targetEl.getContext('2d');
  const hx=bw/2,hy=bh/2,r=sz*dpr,ry=r;
  const srx=Math.min(r*.74,Math.max(r*.52,36*dpr)),sry=srx;
  const info={pad,dpr,bw,bh,hx,hy,srx,sry,isLens,cm,prof};
  this._spriteInfo=info;
  if(!ctx)return {...info,rebuilt:true};
  ctx.clearRect(0,0,bw,bh);
  const strokeDual=(lw,col)=>{
   ctx.strokeStyle='rgba(2,6,23,.46)';ctx.lineWidth=lw+.85*dpr;ctx.stroke();
   ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.stroke();
  };
  ctx.save();
  if(isTip){
   ctx.save();ctx.translate(hx,hy);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));
   const gr=ctx.createRadialGradient(0,0,0,0,0,r);
   for(let i=0;i<=16;i++){const d=i/16;gr.addColorStop(d,`rgba(186,230,253,${(.28*this.tipKern(Math.min(.999,d))).toFixed(3)})`)}
   ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
   ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.restore();
   strokeDual(1.2*dpr,'rgba(255,255,255,.90)');
   if(air){ctx.setLineDash([2*dpr,4*dpr]);ctx.beginPath();ctx.ellipse(hx,hy,r+4*dpr,ry+4*dpr,0,0,TAU);strokeDual(1.15*dpr,'rgba(255,255,255,.85)');ctx.setLineDash([])}
  }else{
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);strokeDual(1.2*dpr,'rgba(255,255,255,.90)');
   if(this.hardness<.95&&tool!=='spray'){ctx.save();ctx.globalAlpha=.45;ctx.setLineDash([3*dpr,3*dpr]);ctx.beginPath();ctx.ellipse(hx,hy,r*Math.max(.05,this.hardness),ry*Math.max(.05,this.hardness),0,0,TAU);strokeDual(1.1*dpr,'rgba(255,255,255,.88)');ctx.restore()}
  }
  if(tool==='morph'){
   const a=r*.5,ay=ry*.5,t=4*dpr,inward=m==='pinch',arrow=(x1,y1,x2,y2)=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);const ang=Math.atan2(y2-y1,x2-x1);ctx.lineTo(x2-t*Math.cos(ang-.5),y2-t*Math.sin(ang-.5));ctx.moveTo(x2,y2);ctx.lineTo(x2-t*Math.cos(ang+.5),y2-t*Math.sin(ang+.5))};
   if(m==='push'&&ax==='free'){
    if(cm&&cm!=='off'&&!isLens){
     this.drawChaosStarTo(ctx,hx,hy,srx,sry,dpr,cm,prof);
    }
   }else{
    ctx.beginPath();
    if(m==='push'){
     if(ax!=='horiz'){arrow(hx,hy,hx,hy-ay);arrow(hx,hy,hx,hy+ay)}
     if(ax!=='vert'){arrow(hx,hy,hx+a,hy);arrow(hx,hy,hx-a,hy)}
    }else if(m==='expand'||m==='pinch'){
     const s1=inward?a:a*.3,s2=inward?a*.3:a,sy1=inward?ay:ay*.3,sy2=inward?ay*.3:ay;
     if(ax==='horiz'){arrow(hx-s1,hy,hx-s2,hy);arrow(hx+s1,hy,hx+s2,hy)}
     else{arrow(hx,hy-sy1,hx,hy-sy2);arrow(hx,hy+sy1,hx,hy+sy2)}
    }else if(m==='radial'){arrow(hx,hy-ay*.15,hx,hy-ay);arrow(hx,hy+ay*.15,hx,hy+ay);ctx.moveTo(hx-a*.5,hy);ctx.lineTo(hx+a*.5,hy)
    }else if(m==='tempo'){arrow(hx+a*.15,hy,hx+a,hy);arrow(hx-a*.15,hy,hx-a,hy);ctx.moveTo(hx,hy-ay*.5);ctx.lineTo(hx,hy+ay*.5)
    }else if(m==='shear'){
     if(ax==='horiz'){arrow(hx-a*.4,hy-ay,hx+a*.4,hy+ay)}
     else{arrow(hx-a,hy+ay*.4,hx+a,hy-ay*.4)}
    }else{ctx.ellipse(hx,hy,a*.45,ay*.45,0,0,Math.PI*1.6)}
    strokeDual(1.2*dpr,'rgba(255,255,255,.90)');
   }
  }
  ctx.restore();
  return {...info,rebuilt:true};
 }
 compositeChaosStarLens(){
  const st=this._lensState;
  if(!st||!this.spriteEl||!this._spriteBaseEl)return;
  const {info,canvas,overlay,cx,cy,rect}=st;
  const ctx=this.spriteEl.getContext('2d');if(!ctx)return;
  ctx.clearRect(0,0,info.bw,info.bh);
  ctx.drawImage(this._spriteBaseEl,0,0);
  this.drawChaosStarTo(ctx,info.hx,info.hy,info.srx,info.sry,info.dpr,info.cm,info.prof,{canvas,overlay,cx,cy,rect,dpr:info.dpr});
 }
 requestLensComposite(){
  if(typeof root.requestAnimationFrame!=='function'){this.compositeChaosStarLens();return}
  if(this._lensFrame)return;
  this._lensFrame=root.requestAnimationFrame(()=>{this._lensFrame=0;this.compositeChaosStarLens()});
 }
 renderMirrorSprite(tool,k,ky){
  const dpr=Math.min(2,Math.max(1,Math.round((root.devicePixelRatio||k||1)*4)/4));
  const sz=Math.max(4,this.size||16),isTip=TIP_TOOLS.has(tool);
  const key=`${isTip?1:0}|${sz}|${dpr}|${isTip?this.roundness.toFixed(3)+'|'+this.angle:''}`;
  const pad=Math.ceil(sz+4)+4;
  if(this._mirrorKey===key&&this._mirrorPad===pad)return pad;
  this._mirrorKey=key;this._mirrorPad=pad;
  const cssSize=pad*2,bw=Math.max(8,Math.ceil(cssSize*dpr));
  const el=this.mirrorSpriteEl;
  if(el.width!==bw||el.height!==bw){el.width=bw;el.height=bw}
  const cssPx=cssSize+'px';
  if(el.style.width!==cssPx)el.style.width=cssPx;
  if(el.style.height!==cssPx)el.style.height=cssPx;
  const ctx=el.getContext('2d');if(!ctx)return pad;
  ctx.clearRect(0,0,bw,bw);
  const hx=bw/2,hy=bw/2,r=sz*dpr,ry=r;
  ctx.save();ctx.globalAlpha=.38;ctx.setLineDash([4*dpr,3*dpr]);ctx.translate(hx,hy);
  if(isTip){ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU)}
  else{ctx.beginPath();ctx.ellipse(0,0,r,ry,0,0,TAU)}
  ctx.restore();
  ctx.save();ctx.globalAlpha=.38;ctx.setLineDash([4*dpr,3*dpr]);ctx.strokeStyle='rgba(255,255,255,.90)';ctx.lineWidth=1.2*dpr;ctx.stroke();ctx.restore();
  return pad;
 }
 updateLaneLockGuide(geo,doc,cx,cy){
  if(!this._spaceHeld||this.laneLock==null){this.hideLaneLock();return}
  const parent=geo.parent,rect=geo.rect,stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height;
  const ln=stereo?clamp(this.laneLock,0,1):0,topY=ln*laneH,botY=topY+laneH;
  if(!this.laneLockEl){
   this.laneLockEl=$('div',{class:'xwe-paint-lane-lock','aria-hidden':'true','data-xwe-paint-lane-lock':'true'});
   this.laneLockBadgeEl=$('span',{class:'xwe-paint-lane-lock-badge'});
   this.laneLockEl.append(this.laneLockBadgeEl);
  }
  if(!this.laneLockEl.isConnected||this.laneLockEl.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');parent.append(this.laneLockEl);this._laneLockKey='';
  }
  const lKey=`${geo.ovLeft.toFixed(1)}|${(geo.ovTop+topY).toFixed(1)}|${rect.width.toFixed(1)}|${laneH.toFixed(1)}`;
  if(this._laneLockKey!==lKey){
   this._laneLockKey=lKey;
   this.laneLockEl.style.left=geo.ovLeft+'px';
   this.laneLockEl.style.top=(geo.ovTop+topY)+'px';
   this.laneLockEl.style.width=rect.width+'px';
   this.laneLockEl.style.height=laneH+'px';
  }
  if(this.laneLockEl.style.display!=='block')this.laneLockEl.style.display='block';
  const lbl=stereo?`${ln===0?'L':'R'} LOCK · Space`:'EDGE LOCK · Space';
  if(this._laneLockTxt!==lbl){this._laneLockTxt=lbl;this.laneLockBadgeEl.textContent=lbl}
  const bw=Math.max(88,lbl.length*6.4+14),bh=18;
  const nearTop=Math.abs(cy-topY)<=Math.abs(cy-botY);
  const bx=clamp(cx-bw/2,6,Math.max(6,rect.width-bw-6)),by=nearTop?4:Math.max(4,laneH-bh-4);
  const lt=`translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0)`;
  if(this._laneLockTf!==lt){this._laneLockTf=lt;this.laneLockBadgeEl.style.transform=lt}
 }
 requestCursorDraw(){
  if(typeof root.requestAnimationFrame!=='function'){this.drawCursorOverlay();return}
  if(this._curFrame)return;
  this._curFrame=root.requestAnimationFrame(()=>{this._curFrame=0;this.drawCursorOverlay()});
 }
 drawCursorOverlay(geoHint=null){
  const ed=this.ed,doc=ed.doc,canvas=this.targetCanvas();
  const onResizeEdge=!this.isScratch()&&ed.options.detailCanvas?.dataset?.xweWorkspaceEdge==='true'&&!this.stroke;
  if(!this.hover||!this.painting()||onResizeEdge||!this.spectral()||!ed.overlay||!doc||!canvas){this.hideCursorOverlay();return}
  if(this.usesFastSprite(this.tool)){this.hideCursorOverlay();return}
  const geo=geoHint&&geoHint.canvas===canvas&&geoHint.rect?.width>0?geoHint:this.cachedGeo();
  if(!geo||!geo.parent||!(geo.rect?.width>0&&geo.rect?.height>0)){this.hideCursorOverlay();return}
  const el=this.ensureCursorOverlay(geo);if(!el)return;
  if(el.style.display!=='block')el.style.display='block';
  const ctx=el.getContext('2d');if(!ctx)return;
  const W=el.width,H=el.height,k=W/Math.max(1,geo.rect.width),ky=H/Math.max(1,geo.rect.height);
  ctx.clearRect(0,0,W,H);
  this.drawCursor(ctx,geo.rect,k,ky,W,H,true);
 }
 /* SPAINT-CURSOR-02: synchronous GPU-composited cursor move on pointermove.
    Fast sprite tools (Morph Chaos Star, Brush, Eraser, Dodge, Blur, FX, Donor, ...) move via a single translate3d() —
    ZERO overlay redraws, ZERO getImageData GPU stalls, ZERO shadowBlur, ZERO layout reflows! */
 updateCursorImmediate(geoHint=null,forceLens=false){
  const ed=this.ed,doc=ed.doc,canvas=this.targetCanvas();
  const onResizeEdge=!this.isScratch()&&ed.options.detailCanvas?.dataset?.xweWorkspaceEdge==='true'&&!this.stroke;
  const show=!!(this.hover&&this.painting()&&!onResizeEdge&&this.spectral()&&ed.overlay&&doc&&canvas);
  if(!show){this.hideCursorLayer();return}
  const geo=geoHint&&geoHint.canvas===canvas&&geoHint.rect?.width>0?geoHint:this.cachedGeo();
  if(!geo||!geo.parent||!(geo.rect?.width>0&&geo.rect?.height>0)){this.hideCursorLayer();return}
  const rect=geo.rect,parent=geo.parent,cx=this.hover.x-rect.left,cy=this.hover.y-rect.top;
  const ext=this.toolExtentPx(rect),exW=Math.max(this.size,ext.rx),exH=Math.max(this.size,ext.ry);
  if(cx<-exW||cx>rect.width+exW||cy<-exH||cy>rect.height+exH){this.hideCursorLayer();return}
  this.updateLaneLockGuide(geo,doc,cx,cy);
  const tool=this.tool;
  if(!this.usesFastSprite(tool)){
   this.hideFastSprites();
   if(!this.cursorOverlay||this.cursorOverlay.style.display!=='block'){
    if(this._curFrame){root.cancelAnimationFrame?.(this._curFrame);this._curFrame=0}
    this.drawCursorOverlay(geo);
   }else{
    this.requestCursorDraw();
   }
   return;
  }
  this.hideCursorOverlay();
  this.ensureSpriteLayers(parent);
  const wasHidden=this.spriteClip.style.display!=='block';
  const k=canvas.width/Math.max(1,rect.width),ky=canvas.height/Math.max(1,rect.height);
  const info=this.renderCursorSprite(tool,k,ky),pad=info.pad;
  const stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height;
  const activeLane=this.stroke?this.stroke.lane:this.laneLock;
  const lane=activeLane??(stereo&&cy>=laneH?1:0);
  const relY=cy-lane*laneH;
  // A canvas CSS cursor disappears in the Space overhang area and cannot
  // clip to a locked channel. Use the same clipped sprite as the browser.
  const needsClip=cx<0||cx>=rect.width||cy<0||cy>=rect.height||
   (activeLane!=null&&(relY<pad||relY+pad>laneH));
  const isLinuxDesktop=Boolean(root.__XenDesktop?.isDesktop)&&root.__XenDesktop?.shell!=='chromium'&&/Linux/i.test((root.navigator&&(root.navigator.platform||root.navigator.userAgent))||'');
  const maxHwCursorPx=isLinuxDesktop?48:124;
  const hwCss=Boolean(root.__XenDesktop?.isDesktop)&&!needsClip&&!info.isLens&&pad*2<=maxHwCursorPx?this.buildHwCursorCss(info,tool):'';
  if(hwCss){
   /* Use the desktop's CSS cursor path where possible. Actual latency depends on the compositor. */
   this.applyHwCursor(canvas,hwCss,this._spriteKey);
   if(this.spriteClip.style.display!=='none')this.spriteClip.style.display='none';
   if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
   this._lensState=null;this._lensDrawnKey='';
  }else{
   if(this._hwCursorTarget)this.clearHwCursor();
   const clipTop=geo.ovTop+lane*laneH;
   const cKey=`${geo.ovLeft.toFixed(1)}|${clipTop.toFixed(1)}|${rect.width.toFixed(1)}|${laneH.toFixed(1)}`;
   if(this._spriteClipKey!==cKey){
    this._spriteClipKey=cKey;
    this.spriteClip.style.left=geo.ovLeft+'px';
    this.spriteClip.style.top=clipTop+'px';
    this.spriteClip.style.width=rect.width+'px';
    this.spriteClip.style.height=laneH+'px';
   }
   if(wasHidden)this.spriteClip.style.display='block';
   const sTf=`translate3d(${(cx-pad).toFixed(1)}px,${(relY-pad).toFixed(1)}px,0)`;
   if(this._spriteTf!==sTf){this._spriteTf=sTf;this.spriteEl.style.transform=sTf}
   if(info.isLens){
    const lensKey=`${this._spriteKey}|${Math.round(cx*2)}|${Math.round(cy*2)}`;
    this._lensState={info,canvas,overlay:this.overlay,cx,cy,rect,key:lensKey};
    if(forceLens||wasHidden||info.rebuilt){
     if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
     this._lensDrawnKey=lensKey;
     this.compositeChaosStarLens();
    }else if(this._lensDrawnKey!==lensKey){
     this._lensDrawnKey=lensKey;
     this.requestLensComposite();
    }
   }else{
    if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
    this._lensState=null;this._lensDrawnKey='';
   }
  }
  if(stereo&&ed.channel==='all'){
   this.ensureMirrorLayers(parent);
   const mPad=this.renderMirrorSprite(tool,k,ky);
   const mirLane=1-lane,mirTop=geo.ovTop+mirLane*laneH;
   const mKey=`${geo.ovLeft.toFixed(1)}|${mirTop.toFixed(1)}|${rect.width.toFixed(1)}|${laneH.toFixed(1)}`;
   if(this._mirrorClipKey!==mKey){
    this._mirrorClipKey=mKey;
    this.mirrorClip.style.left=geo.ovLeft+'px';
    this.mirrorClip.style.top=mirTop+'px';
    this.mirrorClip.style.width=rect.width+'px';
    this.mirrorClip.style.height=laneH+'px';
   }
   if(this.mirrorClip.style.display!=='block')this.mirrorClip.style.display='block';
   const mTf=`translate3d(${(cx-mPad).toFixed(1)}px,${(relY-mPad).toFixed(1)}px,0)`;
   if(this._mirrorTf!==mTf){this._mirrorTf=mTf;this.mirrorSpriteEl.style.transform=mTf}
  }else if(this.mirrorClip&&this.mirrorClip.style.display!=='none'){
   this.mirrorClip.style.display='none';
   this._mirrorTf='';
  }
  const core=P(),f=this.fv();
  if(core){
   const u=clamp(f.lo+(f.hi-f.lo)*(1-relY/Math.max(1,laneH)),0,1),hz=core.uToHz(u,doc.sampleRate);
   const hzTxt=hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz';
   const bx=geo.ovLeft+clamp(cx+this.size+4,6,Math.max(6,rect.width-56));
   const by=geo.ovTop+clamp(cy-14,2,Math.max(2,rect.height-16));
   const hzTf=`translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0)`;
   const hzCtxKey=`${tool}|${lane}|${f.lo}|${f.hi}|${this.size}`;
   const needImmediate=this.hzBadgeEl.style.display!=='block'||this._hzCtxKey!==hzCtxKey||typeof root.requestAnimationFrame!=='function';
   this._hzCtxKey=hzCtxKey;
   if(needImmediate){
    if(this._hzFrame){root.cancelAnimationFrame?.(this._hzFrame);this._hzFrame=0}
    this._hzPending={txt:hzTxt,tf:hzTf};
    this.flushPendingHz();
   }else if(this._hzTxt!==hzTxt||this._hzTf!==hzTf){
    this._hzPending={txt:hzTxt,tf:hzTf};
    if(!this._hzFrame){
     this._hzFrame=root.requestAnimationFrame(()=>{this._hzFrame=0;this.flushPendingHz()});
    }
   }
  }
 }
 drawCursor(ctx,rect,k,ky,W,H,skipLaneLock=false){
  const doc=this.ed.doc,hx=(this.hover.x-rect.left)*k,hy=(this.hover.y-rect.top)*ky,r=this.size*k,ry=this.size*ky,tool=this.tool,core=P();
  const activeLane=this.stroke?this.stroke.lane:this.laneLock;
  const g=this.geometry(this.hover.x,this.hover.y,activeLane,rect),R=core.ROWS;
  const ext=this.toolExtentPx(rect),exW=Math.max(r,ext.rx*k),exH=Math.max(ry,ext.ry*ky);
  if(hx<-exW||hx>W+exW||hy<-exH||hy>H+exH)return;
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;
  const laneTop=(g.lane*g.laneH)*ky,lanePixH=g.laneH*ky,yOfU=u=>laneTop+(1-(u-this.fv().lo)/(this.fv().hi-this.fv().lo))*lanePixH;
  const clipToLane=lane=>{if(!g.stereo)return;ctx.beginPath();ctx.rect(0,(lane*g.laneH)*ky,W,lanePixH);ctx.clip()};
  const drawLaneLockGuide=()=>{
   if(skipLaneLock||!this._spaceHeld||this.laneLock==null)return;
   const ln=g.stereo?clamp(this.laneLock,0,1):0,topY=ln*lanePixH,botY=topY+lanePixH;
   const yTopDraw=Math.max(1*ky,topY),yBotDraw=Math.min(H-1*ky,botY);
   ctx.save();
   ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3.4*k;ctx.setLineDash([6*k,4*k]);
   ctx.beginPath();ctx.moveTo(0,yTopDraw);ctx.lineTo(W,yTopDraw);ctx.moveTo(0,yBotDraw);ctx.lineTo(W,yBotDraw);ctx.stroke();
   ctx.strokeStyle='rgba(103,232,249,.95)';ctx.lineWidth=1.8*k;ctx.stroke();ctx.setLineDash([]);
   const lbl=g.stereo?`${ln===0?'L':'R'} LOCK · Space`:'EDGE LOCK · Space';
   ctx.font=`700 ${10*k}px system-ui`;
   const tw=ctx.measureText(lbl).width,bw=tw+12*k,bh=16*k;
   const nearTop=Math.abs(hy-topY)<=Math.abs(hy-botY);
   const bx=clamp(hx-bw/2,6*k,W-bw-6*k),by=nearTop?clamp(topY+4*k,4*k,H-bh-4*k):clamp(botY-bh-4*k,4*k,H-bh-4*k);
   ctx.fillStyle='rgba(8,22,40,.92)';ctx.strokeStyle='rgba(103,232,249,.85)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   ctx.fillStyle='#a5f3fc';ctx.textBaseline='middle';ctx.fillText(lbl,bx+6*k,by+bh/2+.5*k);
   ctx.restore();
  };
  if(tool==='stamp'){
   if(this.stampPhase==='selecting'||!this.stamp){/* capture cross-hair */
    ctx.setLineDash([4*k,3*k]);ctx.strokeStyle=this.stampCut?'rgba(244,63,94,.95)':'rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(hx-12*k,hy);ctx.lineTo(hx+12*k,hy);ctx.moveTo(hx,hy-12*ky);ctx.lineTo(hx,hy+12*ky);ctx.stroke();
    ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle=this.stampCut?'#fecdd3':'#e0f7ff';ctx.textBaseline='bottom';ctx.fillText(this.stampCut?'drag to capture + cut out':'drag to capture (Cut / Alt: + cut out)',clamp(hx+8*k,6*k,W-180*k),clamp(hy-6*k,14*ky,H-4*ky));drawLaneLockGuide();ctx.restore();return;
   }
   /* the stamp's ghost: exactly the transform the sound gets (persistent warp + non-persistent scale/rotate/mirror), clipped truthfully to the active stereo lane */
   const pl=this.stampPlace(g,this.hover.shift),st=this.stamp,x=this.stampXf,img=this.ghostImage(),soft=clamp(this.stampSoft,0,1),cw=pl.cw;
   const kx=core.HOP/g.framesPerPx*k,ksy=pl.uRow/g.uPerPx*ky,cy=yOfU(pl.u);
   const traceStampOutline=()=>{
    ctx.beginPath();
    if(cw.identity){
     ctx.rect(-st.width/2,-st.height/2,st.width,st.height);
    }else{
     for(let i=0;i<cw.outline.length;i++){
      const ox=cw.outline[i][0]*st.width,oy=cw.outline[i][1]*st.height;
      if(i===0)ctx.moveTo(ox,oy);else ctx.lineTo(ox,oy);
     }
     ctx.closePath();
    }
   };
   ctx.save();clipToLane(g.lane);
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);ctx.globalAlpha=this.hover.alt?.55:.8;
   if(img){
    if(cw.identity)ctx.drawImage(img,-st.width/2,-st.height/2);
    else ctx.drawImage(img,cw.minX*st.width,cw.minY*st.height,(cw.maxX-cw.minX)*st.width,(cw.maxY-cw.minY)*st.height);
   }
   ctx.restore();
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);
   traceStampOutline();
   ctx.restore();
   ctx.strokeStyle=this.hover.alt?'rgba(244,63,94,.95)':(cw.identity?'rgba(255,255,255,.85)':'rgba(103,232,249,.92)');ctx.setLineDash([5*k,3*k]);ctx.stroke();
   if(soft>.01&&soft<.99){
    ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);ctx.beginPath();
    if(cw.identity){
     const iw=st.width*(1-soft),ih=st.height*(1-soft);
     ctx.rect(-iw/2,-ih/2,iw,ih);
    }else{
     const lo=soft*.5,hi=1-lo,seg=18,pt={x:0,y:0};
     let first=true;
     const push=(u,v)=>{cw.forward(u,v,pt);const px=pt.x*st.width,py=pt.y*st.height;if(first){ctx.moveTo(px,py);first=false}else ctx.lineTo(px,py)};
     for(let i=0;i<seg;i++)push(lo+(hi-lo)*i/seg,lo);
     for(let i=0;i<seg;i++)push(hi,lo+(hi-lo)*i/seg);
     for(let i=0;i<seg;i++)push(hi-(hi-lo)*i/seg,hi);
     for(let i=0;i<seg;i++)push(lo,hi-(hi-lo)*i/seg);
     ctx.closePath();
    }
    ctx.restore();ctx.globalAlpha=.45;ctx.setLineDash([2*k,3*k]);ctx.stroke();ctx.globalAlpha=1;
   }
   ctx.restore();
   if(doc.channels.length===2&&this.ed.channel==='all'){
    const mirLane=1-g.lane,mirCy=(mirLane*g.laneH+(cy/ky-g.lane*g.laneH))*ky;
    ctx.save();clipToLane(mirLane);ctx.globalAlpha=.38;ctx.setLineDash([4*k,3*k]);
    ctx.save();ctx.translate(hx,mirCy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);traceStampOutline();ctx.restore();
    ctx.strokeStyle=this.hover.alt?'rgba(244,63,94,.85)':'rgba(255,255,255,.85)';ctx.stroke();ctx.restore();
   }
   ctx.setLineDash([]);
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';ctx.fillText((this.hover.alt?'carve · ':'')+st.name+(cw.identity?'':' · warped')+(this.hover.shift?' · original pitch':'')+(soft>.01?' · soft '+Math.round(soft*100)+' %':''),clamp(hx+8*k,6*k,Math.max(6*k,W-150*k)),clamp(cy-6*k,14*ky,H-4*ky));
   drawLaneLockGuide();ctx.restore();return;
  }
  if(tool==='clone'){const sr=doc.sampleRate,v=this.activeViewport(),span=Math.max(1,v.end-v.start),f=this.fv();let off=this.stroke?.off||this.cloneOff;
   const uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,fEff=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame;
   if(!this.stroke)off=this.cloneOffset(g,'hover',!!this.hover.alt);
   ctx.save();clipToLane(g.lane);
   if(this.cloneMode==='clone'&&this.cloneShape==='lasso'){/* CLONE-LASSO-01: the traced shape at the source (dashed) and where it lands (solid) */
    const X=fr=>(fr-v.start)/span*W,path=(pts,df,du)=>{ctx.beginPath();pts.forEach((q,i)=>{const x=X(q.frame+df),y=yOfU(q.u+du);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath()};
    ctx.font=`600 ${10*k}px system-ui`;ctx.textBaseline='bottom';
    if(this.cloneTrace){ctx.strokeStyle='rgba(249,168,212,.95)';ctx.setLineDash([3*k,2*k]);path(this.cloneTrace.pts,0,0);ctx.stroke();ctx.setLineDash([])}
    else if(this.cloneLasso){const Lz=this.cloneLasso;ctx.save();ctx.strokeStyle='rgba(249,168,212,.95)';ctx.setLineDash([4*k,3*k]);path(Lz.pts,0,0);ctx.stroke();ctx.restore();
     if(off){ctx.save();path(Lz.pts,off.frame,off.u);ctx.fillStyle='rgba(103,232,249,.10)';ctx.fill();ctx.stroke();ctx.restore();
      const semi=off.u*Math.log(P().maxHz(sr)/P().MIN_HZ)/Math.log(2)*12;ctx.fillStyle='#f8fafc';ctx.fillText('lasso copy · '+(off.frame>=0?'+':'')+(off.frame/sr).toFixed(2)+' s · '+(semi>=0?'+':'')+semi.toFixed(this.cloneSnap?0:1)+' st · '+this.cloneMix,clamp(hx+8*k,6*k,Math.max(6*k,W-220*k)),clamp(hy-8*k,14*ky,H-4*ky))}}
    else{ctx.fillStyle='#fbcfe8';ctx.fillText('Drag around the structure to copy (lasso)',clamp(hx+8*k,6*k,Math.max(6*k,W-220*k)),clamp(hy-6*k,14*ky,H-4*ky));ctx.beginPath();ctx.arc(hx,hy,3*k,0,TAU);ctx.stroke()}
    ctx.restore();drawLaneLockGuide();ctx.restore();return}
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3*k;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;ctx.stroke();
   if(off){const sx=hx-off.frame/span*W,sy=hy+off.u/(f.hi-f.lo)*lanePixH;ctx.save();ctx.strokeStyle='rgba(249,168,212,.95)';ctx.setLineDash([4*k,3*k]);ctx.beginPath();ctx.ellipse(sx,sy,r,ry,0,0,TAU);ctx.moveTo(sx-6*k,sy);ctx.lineTo(sx+6*k,sy);ctx.moveTo(sx,sy-6*ky);ctx.lineTo(sx,sy+6*ky);ctx.stroke();ctx.setLineDash([2*k,4*k]);ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(hx,hy);ctx.stroke();ctx.restore()}
   ctx.restore();
   if(!off){ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fbcfe8';ctx.textBaseline='bottom';ctx.fillText('Alt-click: set the source',clamp(hx+8*k,6*k,Math.max(6*k,W-140*k)),clamp(hy-6*k,14*ky,H-4*ky))}
   drawLaneLockGuide();ctx.restore();return}
  if(tool==='partial'){
   const hov=this._partialDragging?null:this._pHover;
   const fmtHz=hz=>hz>=1000?(hz/1000).toFixed(2)+' kHz':hz.toFixed(1)+' Hz';
   const drawBadge=(text,bx,by,accent,border)=>{
    ctx.save();ctx.font=`600 ${10*k}px system-ui`;
    const padX=6*k,padY=3.5*k,tw=ctx.measureText(text).width,bw=tw+padX*2,bh=13*k+padY*2;
    let rx=bx+10*k,ry=by-bh-6*k;
    if(rx+bw>W-6*k)rx=Math.max(6*k,bx-bw-10*k);
    if(ry<4*k)ry=by+10*k;
    ctx.fillStyle='rgba(7,12,24,.90)';ctx.strokeStyle=border;ctx.lineWidth=1*k;
    ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(rx,ry,bw,bh,4*k);else ctx.rect(rx,ry,bw,bh);ctx.fill();ctx.stroke();
    ctx.fillStyle=accent;ctx.textBaseline='middle';ctx.fillText(text,rx+padX,ry+bh/2+.5*k);
    ctx.restore();
   };
   const drawVertArrows=(cx,cy,color)=>{
    const d=9*k,a=3.5*k;
    ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.5*k;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();
    ctx.moveTo(cx,cy-d-a);ctx.lineTo(cx,cy-d+2*k);ctx.moveTo(cx-a,cy-d);ctx.lineTo(cx,cy-d-a);ctx.lineTo(cx+a,cy-d);
    ctx.moveTo(cx,cy+d+a);ctx.lineTo(cx,cy+d-2*k);ctx.moveTo(cx-a,cy+d);ctx.lineTo(cx,cy+d+a);ctx.lineTo(cx+a,cy+d);
    ctx.stroke();ctx.restore();
   };
   if(this._partialDragging){
    const n=this.pSel.size,sign=this.pCents>0?'+':'';
    const rootHz=this.selectedRootHz(),shiftedRoot=rootHz?rootHz*Math.pow(2,this.pCents/1200):0;
    ctx.strokeStyle='#fde047';ctx.fillStyle='#fde047';ctx.lineWidth=1.8*k;
    ctx.beginPath();ctx.arc(hx,hy,5*k,0,TAU);ctx.stroke();
    drawVertArrows(hx,hy,'#fde047');
    drawBadge(`↕ ${n>1?`${n} partials · `:''}${sign}${Math.round(this.pCents)} ct${shiftedRoot?` · ${fmtHz(shiftedRoot)}`:''}`,hx,hy,'#fef08a','rgba(250,204,21,.85)');
    ctx.restore();return;
   }
   if(hov){
    const snapY=yOfU(hov.u),isGrab=hov.isSel&&!hov.alt&&!hov.shift,isFam=hov.alt;
    const strokeCol=isGrab?'#fde047':(isFam?'#c4b5fd':'#38bdf8');
    const borderCol=isGrab?'rgba(250,204,21,.82)':(isFam?'rgba(167,139,250,.85)':'rgba(56,189,248,.82)');
    const textCol=isGrab?'#fef08a':(isFam?'#e9d5ff':'#bae6fd');
    ctx.strokeStyle=strokeCol;ctx.lineWidth=1.8*k;
    ctx.beginPath();ctx.arc(hx,snapY,5.5*k,0,TAU);ctx.stroke();
    ctx.fillStyle=strokeCol;ctx.beginPath();ctx.arc(hx,snapY,2.2*k,0,TAU);ctx.fill();
    if(isGrab){
     drawVertArrows(hx,snapY,'#fde047');
     const n=this.pSel.size,ct=Math.round(this.pCents);
     drawBadge(`↕ Drag to retune${n>1?` (${n} grabbed)`:''} · ${fmtHz(hov.hz)}${ct?` (${ct>0?'+':''}${ct} ct)`:''}`,hx,snapY,textCol,borderCol);
    }else if(isFam){
     const fn=hov.famIds?.size||1;
     drawBadge(`${hov.shift?'+ Shift+Alt · Add':'Alt-click · Grab'} Harmonic Family (${fn} partial${fn>1?'s':''} · f0 ${fmtHz(hov.famF0)})`,hx,snapY,textCol,borderCol);
    }else{
     const offCt=Math.round((1200*Math.log2(hov.hz/440)%100+150)%100-50);
     drawBadge(`${hov.shift?'+ Shift · Add':'Click · Grab'} partial · ${fmtHz(hov.hz)} (${offCt>0?'+':''}${offCt} ct)`,hx,snapY,textCol,borderCol);
    }
    ctx.restore();return;
   }
   /* Empty space: subtle neutral reticle + helpful contextual hint so the user knows they are NOT locked on a partial yet */
   ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1.1*k;
   ctx.beginPath();ctx.arc(hx,hy,4*k,0,TAU);ctx.stroke();
   if(this.session?.skelPending){
    drawBadge('Analyzing partials…',hx,hy,'#94a3b8','rgba(148,163,184,.45)');
   }else if(this.hover.alt){
    drawBadge('Alt · aim at a partial line for Harmonic Family',hx,hy,'#c4b5fd','rgba(167,139,250,.55)');
   }else if(this.pSel.size){
    drawBadge(`${this.pSel.size} grabbed · aim at gold line to drag (Esc to release)`,hx,hy,'#cbd5e1','rgba(148,163,184,.45)');
   }
   ctx.restore();return;
  }
  if(tool==='donorExtract'){
   const isLasso=this.extractShape==='lasso',hz=core.uToHz(g.u,doc.sampleRate);
   const hzTxt=hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz';
   ctx.strokeStyle='rgba(244,114,208,.95)';ctx.lineWidth=1.4*k;
   ctx.beginPath();ctx.moveTo(hx-10*k,hy);ctx.lineTo(hx-3*k,hy);ctx.moveTo(hx+3*k,hy);ctx.lineTo(hx+10*k,hy);
   ctx.moveTo(hx,hy-10*ky);ctx.lineTo(hx,hy-3*ky);ctx.moveTo(hx,hy+3*ky);ctx.lineTo(hx,hy+10*ky);ctx.stroke();
   ctx.strokeStyle='rgba(103,232,249,.95)';ctx.lineWidth=1.2*k;
   if(isLasso){ctx.setLineDash([2.5*k,2*k]);ctx.beginPath();ctx.ellipse(hx,hy,5.5*k,4.2*ky,-0.35,0,TAU);ctx.stroke();ctx.setLineDash([])}
   else{ctx.strokeRect(hx-4.5*k,hy-4.5*ky,9*k,9*ky)}
   const label=`${isLasso?'Trace lasso to extract timbre':'Drag box to extract timbre'} · ${hzTxt}`;
   ctx.save();ctx.font=`600 ${10*k}px system-ui`;
   const padX=6*k,padY=3*k,tw=ctx.measureText(label).width,bw=tw+padX*2,bh=13*k+padY*2;
   let bx=hx+11*k,by=hy-bh-6*k;if(bx+bw>W-6*k)bx=Math.max(6*k,hx-bw-11*k);if(by<4*k)by=hy+11*k;
   ctx.fillStyle='rgba(7,12,24,.90)';ctx.strokeStyle='rgba(244,114,208,.75)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   ctx.fillStyle='#fbcfe8';ctx.textBaseline='middle';ctx.fillText(label,bx+padX,by+bh/2+.5*k);
   ctx.restore();ctx.restore();return;
  }
  /* Truthful stereo horizon clipping: the brush footprint is strictly clipped to the active lane [laneTop .. laneTop + lanePixH]
     so the circle / crescent always matches the exact edited frequency region pixel-for-pixel. */
  ctx.save();
  clipToLane(g.lane);
  if(TIP_TOOLS.has(tool)){
   /* the tip as it acts: its shape (roundness, angle) and its profile as a fill — bright where it is strong */
   const yRatio=ky/Math.max(1e-6,k);
   ctx.save();ctx.translate(hx,hy);ctx.scale(1,yRatio);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));
   const gr=ctx.createRadialGradient(0,0,0,0,0,r);for(let i=0;i<=16;i++){const d=i/16;gr.addColorStop(d,`rgba(186,230,253,${(.28*this.tipKern(Math.min(.999,d))).toFixed(3)})`)}
   ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.restore();
   ctx.save();ctx.translate(hx,hy);ctx.scale(1,yRatio);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.restore();
   ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3*k;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;ctx.stroke();
   if(this.flow<1){ctx.setLineDash([2*k,4*k]);ctx.beginPath();ctx.ellipse(hx,hy,r+4*k,ry+4*ky,0,0,TAU);ctx.stroke();ctx.setLineDash([])}/* airbrush */
  }else if(tool==='timbre'){
   const src=this.timbreSource();
   if(this.stampPhase==='selecting'||!src){ctx.restore();ctx.setLineDash([4*k,3*k]);ctx.beginPath();ctx.moveTo(hx-12*k,hy);ctx.lineTo(hx+12*k,hy);ctx.moveTo(hx,hy-12*ky);ctx.lineTo(hx,hy+12*ky);ctx.stroke();
    ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#e0f7ff';ctx.textBaseline='bottom';ctx.fillText('drag to capture a timbre (Alt: + cut out)',hx+8*k,clamp(hy-6*k,14*ky,H-4*ky));drawLaneLockGuide();ctx.restore();return}
   /* the source's partials + breath/air halo relative to the pointer (fundamental sits at the pointer) */
   const f=this.fv(),uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,uStart=this.stroke?(g.laneLocked&&Number.isFinite(this.stroke.start.uRaw)?this.stroke.start.uRaw:this.stroke.start.u):uEff,u0=this.hover.shift&&this.stroke?uStart:uEff;
   if(src.breathProf){
    const bp=src.breathProf,bh=bp.length,step=Math.max(1,Math.floor(bh/40));
    ctx.save();ctx.strokeStyle='rgba(103,232,249,.65)';
    for(let idx=0;idx<bh;idx+=step){
     const bv=bp[idx];if(bv<.025)continue;
     const u=u0+(src.refY-idx)*src.uRow;if(u<f.lo||u>f.hi)continue;
     const y=yOfU(u);ctx.globalAlpha=clamp(bv*.9,.08,.48);ctx.lineWidth=Math.max(1.5*k,step*src.uRow/(f.hi-f.lo)*lanePixH);
     ctx.beginPath();ctx.moveTo(hx-r*.92,y);ctx.lineTo(hx+r*.92,y);ctx.stroke();
    }
    ctx.restore();
   }
   ctx.strokeStyle='rgba(249,168,212,.95)';
   for(const [off,v] of src.peaks){const u=u0+off*src.uRow;if(u<f.lo||u>f.hi)continue;const y=yOfU(u);ctx.globalAlpha=.3+.7*v;ctx.lineWidth=(1+1.5*v)*k;ctx.beginPath();ctx.moveTo(hx-r,y);ctx.lineTo(hx+r,y);ctx.stroke()}
   ctx.globalAlpha=.9;ctx.lineWidth=1.3*k;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(hx-r,hy);ctx.lineTo(hx-r,hy-6*ky);ctx.moveTo(hx+r,hy);ctx.lineTo(hx+r,hy-6*ky);ctx.stroke();
  }else{
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3*k;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;ctx.stroke();
   if(this.hardness<.95&&!['harmonic','spray','formant'].includes(tool)){ctx.globalAlpha=.45;ctx.setLineDash([3*k,3*k]);ctx.beginPath();ctx.ellipse(hx,hy,r*Math.max(.05,this.hardness),ry*Math.max(.05,this.hardness),0,0,TAU);ctx.stroke()}
  }
  ctx.setLineDash([]);ctx.globalAlpha=.9;
  if(tool==='harmonic'){/* where the overtones land */
   const uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,f0=core.uToHz(uEff,doc.sampleRate),ratio=1-.8*this.rolloff;
   if(Number.isFinite(f0)&&f0>1){
    for(let h=1;h<=Math.round(this.partials);h++){const u=core.hzToU(f0*h,doc.sampleRate);if(u<this.fv().lo)continue;if(u>this.fv().hi)break;const y=yOfU(u);ctx.globalAlpha=.35+.6*Math.pow(ratio,h-1);ctx.beginPath();ctx.moveTo(hx-r*.8,y);ctx.lineTo(hx+r*.8,y);ctx.stroke()}
   }
   ctx.globalAlpha=.9;
  }
  if(tool==='formant'){/* the vowel's formants as bands across the brush */
   ctx.strokeStyle='rgba(249,168,212,.95)';for(const [hz,lv] of VOWELS[this.vowel]){const u=core.hzToU(hz,doc.sampleRate);if(u<this.fv().lo||u>this.fv().hi)continue;const y=yOfU(u);ctx.lineWidth=(1+2*lv)*k;ctx.beginPath();ctx.moveTo(hx-r,y);ctx.lineTo(hx+r,y);ctx.stroke()}
   ctx.lineWidth=1.3*k;ctx.strokeStyle='rgba(255,255,255,.9)';
  }
  if(tool==='morph'){
   const a=r*.5,ay=ry*.5,t=4*k,m=this.morphMode,inward=m==='pinch',ax=this.hover.shift?'vert':(this.morphAxis||'free'),arrow=(x1,y1,x2,y2)=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);const ang=Math.atan2(y2-y1,x2-x1);ctx.lineTo(x2-t*Math.cos(ang-.5),y2-t*Math.sin(ang-.5));ctx.moveTo(x2,y2);ctx.lineTo(x2-t*Math.cos(ang+.5),y2-t*Math.sin(ang+.5))};
   if(m==='push'&&ax==='free'){
    const cm=this.morphCursor||'complement';
    if(cm!=='off'){
     const srx=Math.min(r*.74,Math.max(r*.52,36*k)),sry=srx*(ry/Math.max(1e-6,r));
     const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise';
     this.drawChaosStarTo(ctx,hx,hy,srx,sry,k,cm,prof,{canvas:this.targetCanvas(),overlay:this.overlay,cx:this.hover.x-rect.left,cy:this.hover.y-rect.top,rect,dprX:k,dprY:ky});
    }
   }else{
    ctx.beginPath();
    if(m==='push'){
     if(ax!=='horiz'){arrow(hx,hy,hx,hy-ay);arrow(hx,hy,hx,hy+ay)}
     if(ax!=='vert'){arrow(hx,hy,hx+a,hy);arrow(hx,hy,hx-a,hy)}
    }else if(m==='expand'||m==='pinch'){
     const s1=inward?a:a*.3,s2=inward?a*.3:a,sy1=inward?ay:ay*.3,sy2=inward?ay*.3:ay;
     if(ax==='horiz'){arrow(hx-s1,hy,hx-s2,hy);arrow(hx+s1,hy,hx+s2,hy)}
     else{arrow(hx,hy-sy1,hx,hy-sy2);arrow(hx,hy+sy1,hx,hy+sy2)}
    }else if(m==='radial'){arrow(hx,hy-ay*.15,hx,hy-ay);arrow(hx,hy+ay*.15,hx,hy+ay);ctx.moveTo(hx-a*.5,hy);ctx.lineTo(hx+a*.5,hy)
    }else if(m==='tempo'){arrow(hx+a*.15,hy,hx+a,hy);arrow(hx-a*.15,hy,hx-a,hy);ctx.moveTo(hx,hy-ay*.5);ctx.lineTo(hx,hy+ay*.5)
    }else if(m==='shear'){
     if(ax==='horiz'){arrow(hx-a*.4,hy-ay,hx+a*.4,hy+ay)}
     else{arrow(hx-a,hy+ay*.4,hx+a,hy-ay*.4)}
    }else{ctx.ellipse(hx,hy,a*.45,ay*.45,0,0,Math.PI*1.6)}
    ctx.stroke();
   }
  }
  ctx.restore();/* end active-lane clip */
  if(doc.channels.length===2&&this.ed.channel==='all'&&tool!=='partial'&&tool!=='timbre'){
   const mirLane=1-g.lane,mirY=(mirLane*g.laneH+(hy/ky-g.lane*g.laneH))*ky;
   ctx.save();clipToLane(mirLane);ctx.globalAlpha=.38;ctx.setLineDash([4*k,3*k]);ctx.translate(hx,mirY);
   if(TIP_TOOLS.has(tool)){ctx.scale(1,ky/Math.max(1e-6,k));ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU)}
   else{ctx.beginPath();ctx.ellipse(0,0,r,ry,0,0,TAU)}
   ctx.stroke();ctx.restore();
  }
  drawLaneLockGuide();
  const hz=core.uToHz(g.u,doc.sampleRate);
  ctx.globalAlpha=1;ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';
  ctx.fillText(hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz',clamp(hx+r+4*k,6*k,Math.max(6*k,W-56*k)),clamp(hy-2*k,14*ky,H-4*ky));
  ctx.restore();
 }
 /* ---------- SPECTRAL-LAYERS-01: Non-Destructive Multi-Layer Stack Controller & Dock UI ---------- */
 ensureSessionLayers(s){
  if(!s)return;
  const layApi=LAY();if(!layApi)return;
  if(!Array.isArray(s.layers)||!s.layers.length){
   const first=layApi.createLayer({id:'ly_'+(++this._layerSeq),name:'Layer 1',colorIndex:0,frames:s.lay.frames,C:s.C,fields:s.fields});
   s.layers=[first];
   s.activeLayerId=first.id;
  }
  const al=this.activeLayer(s)||s.layers[s.layers.length-1];
  if(al){s.activeLayerId=al.id;s.fields=al.fields}
 }
 activeLayer(s=this.session){
  if(!s?.layers?.length)return null;
  return s.layers.find(l=>l.id===s.activeLayerId)||s.layers[s.layers.length-1]||null;
 }
 allSessionFieldNames(s=this.session){
  if(!s)return [];
  if(!s.layers?.length)return Object.keys(s.fields||{});
  const set=new Set();
  for(const l of s.layers)if(l?.fields)for(const k of Object.keys(l.fields))set.add(k);
  return [...set];
 }
 markCompDirty(s,c0,c1){
  if(!s)return;
  if(!s.compFields){s.compKey='';s.compStructKey='';s.compDirty=null;return}
  const al=this.activeLayer(s),off=al?(al.offsetCols|0):0,M=s.lay.frames;
  const a=Math.max(0,(c0|0)+off),b=Math.min(M-1,(c1|0)+off);
  s.compKey='';
  if(a>b)return;
  if(s.compDirty){s.compDirty.c0=Math.min(s.compDirty.c0,a);s.compDirty.c1=Math.max(s.compDirty.c1,b)}
  else s.compDirty={c0:a,c1:b};
 }
 compositeFields(s=this.session){
  if(!s)return null;
  const layApi=LAY();
  if(!layApi||!s.layers?.length)return s.fields;
  const sig=layApi.layersSignature(s.layers);
  if(s.compFields&&s.compKey===sig&&!s.compDirty)return s.compFields;
  const structSig=layApi.layersStructureSignature?layApi.layersStructureSignature(s.layers):'';
  if(s.compFields&&structSig&&s.compStructKey===structSig&&s.compDirty){
   const al=this.activeLayer(s);
   if(al&&s.compFields===al.fields){s.compDirty=null;s.compKey=sig;return s.compFields}
   if(layApi.compositeLayersColumns?.(s.layers,s.lay.frames,s.C,P().FIELD_DEFAULTS,{rows:P().ROWS,c0:s.compDirty.c0,c1:s.compDirty.c1,dst:s.compFields})){
    s.compDirty=null;s.compKey=sig;return s.compFields;
   }
  }
  s.compFields=layApi.compositeLayers(s.layers,s.lay.frames,s.C,P().FIELD_DEFAULTS,{rows:P().ROWS});
  s.compKey=sig;s.compStructKey=structSig;s.compDirty=null;
  return s.compFields;
 }
 refreshLayersDirtyFlag(s=this.session){
  if(!s){this._layersHaveContent=false;return false}
  const layApi=LAY();
  if(!layApi||!s.layers?.length){this._layersHaveContent=false;return false}
  const defs=P().FIELD_DEFAULTS;
  let any=false;
  for(const l of s.layers){if(layApi.isLayerDirty(l,defs)){any=true;break}}
  this._layersHaveContent=any;
  return any;
 }
 snapshotLayerStack(s){
  const layApi=LAY();
  if(!s?.layers?.length||!layApi)return null;
  return {
   activeLayerId:s.activeLayerId,
   layers:s.layers.map(l=>({...l,fields:layApi.cloneFields(l.fields)})),
  };
 }
 pushLayerOpUndo(s,label,beforeSnap){
  const afterSnap=this.snapshotLayerStack(s);
  if(!beforeSnap||!afterSnap)return;
  const R=P().ROWS,M=s.lay.frames;
  let fieldCount=0;
  for(const l of afterSnap.layers)fieldCount+=Object.keys(l.fields||{}).length;
  const bytes=Math.max(4096,fieldCount*M*R*s.C*4);
  this.undoStack.push({id:++this._strokeIdSeq,kind:'layerOp',label,before:beforeSnap,after:afterSnap,c0:0,c1:M-1,bytes});
  this.redoStack=[];
  let uBytes=this.undoBytes();
  while(this.undoStack.length>6&&uBytes>MAX_UNDO_BYTES){const drop=this.undoStack.shift();uBytes-=drop?.bytes||0}
 }
 invalidateLayerComposite(s,{immediate=true,status=''}={}){
  if(!s)return;
  s.compKey='';s.compStructKey='';s.compFields=null;s.compDirty=null;
  this.warp=null;s.liveDirty=null;s.visDirty=null;
  s.version++;
  this.refreshLayersDirtyFlag(s);
  this.updateVis(0,s.lay.frames-1,0,P().ROWS-1);
  if(status)this.ed.setStatus(status);
  if(this.dirty){
   if(immediate){
    if(this._layerOpacityTimer){root.clearTimeout(this._layerOpacityTimer);this._layerOpacityTimer=0}
    if(!this.restoreCachedRender())this.scheduleRender(0);
   }else{
    if(this._layerOpacityTimer)root.clearTimeout(this._layerOpacityTimer);
    this._layerOpacityTimer=root.setTimeout(()=>{this._layerOpacityTimer=0;if(this.session===s&&this.dirty&&!this.restoreCachedRender())this.scheduleRender(0)},90);
   }
  }else{
   if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
   if(this.pending){this.pending.resolve(false);this.pending=null}
   this.cancelQueuedRenders();
   s.preview=null;s.asset=null;s.renderedVersion=s.version;
   this.ed.options.onViewChange?.();
   this.notifyAudioChanged();
  }
  if(this.dirty)this.scheduleAutoSaveDraft?.();
  else void this.clearAutoSavedDraft?.();
  if(immediate)this.sync();
 }
 appliedArchiveForCurrentDoc(){
  const doc=this.ed?.doc;if(!doc||!this._appliedLayerArchives?.size)return null;
  return this._appliedLayerArchives.get(doc.id+':'+doc.revision)||null;
 }
 async reopenAppliedLayers(){
  if(this.applying)return false;
  const arch=this.appliedArchiveForCurrentDoc();
  if(!arch||!LAY())return false;
  if(this.session){this.notice('Close or apply the current spectral session before reopening archived layers.',2800);return false}
  const ed=this.ed,core=P(),waveCore=root.__XenWaveCoreW01;
  const unpacked=LAY().unpackLayerStack(arch.packed,core.FIELD_DEFAULTS);
  if(!unpacked||!unpacked.layers.length)return false;
  const prevDoc=(waveCore?.undo&&ed.doc?.history?.past?.length)?waveCore.undo(ed.doc):arch.preDoc;
  const targetDoc=(prevDoc&&prevDoc!==ed.doc&&prevDoc.frames>=unpacked.b)?prevDoc:arch.preDoc;
  if(!targetDoc)return false;
  await ed.publish(targetDoc,`Reopened ${unpacked.layers.length} non-destructive spectral layer${unpacked.layers.length===1?'':'s'}`,{preserveChain:true});
  const doc=ed.doc;
  const lay=core.layout(unpacked.a,unpacked.b),C=Math.min(unpacked.C,doc.channels.length);
  const e0=Math.max(0,unpacked.a-core.N),e1=Math.min(doc.frames,unpacked.b+core.N);
  const baseAsset=this.isScratch()?(ed.scratchPeakAsset?.asset||{channelCount:C,leftSamples:doc.channels[0],rightSamples:doc.channels[1],monoSamples:doc.channels[0],sampleRate:doc.sampleRate}):(ed.source?.sourceAsset||ed.committedAsset||null);
  let maxSeq=this._layerSeq||0;
  for(const l of unpacked.layers){
   const m=String(l.id||'').match(/^ly_(\d+)$/);
   if(m)maxSeq=Math.max(maxSeq,Number(m[1]));
   this.nextLayerRev?.(l);
  }
  this._layerSeq=maxSeq;
  const al=unpacked.layers.find(l=>l.id===unpacked.activeLayerId)||unpacked.layers[unpacked.layers.length-1];
  this.session={
   id:++this.job,doc,sr:doc.sampleRate,a:unpacked.a,b:unpacked.b,lay,C,
   fields:al.fields,layers:unpacked.layers,activeLayerId:al.id,
   compKey:'',compStructKey:'',compFields:null,compDirty:null,baseAsset,
   excerpt:{start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))},
   donorAnchor:unpacked.donorAnchor||{},
   preview:null,work:null,asset:null,vis:[],visDirty:null,version:1,renderedVersion:-1,renderCache:new Map()
  };
  this.undoStack=[];this.redoStack=[];this.bypassPreview=false;
  this.refreshLayersDirtyFlag(this.session);
  this.layersOpen=true;
  this.savePrefs();
  this.initRunner(this.session);
  this.updateVis(0,lay.frames-1,0,core.ROWS-1);
  this.scheduleRender(0);
  this.notice(`Restored ${unpacked.layers.length} non-destructive Spectral Layer${unpacked.layers.length===1?'':'s'} — edit any layer live and Apply again when ready.`,3800);
  this.sync();
  return true;
 }
 /* Layers Dock, Material Recipe Library & Auto-Draft methods attached by src/post-oct/015d-xen-wave-spaint-layers-ui-w01.js */
 unmount(){
  this._draftLookup=null;
  this._draggingOpacityLayerId=null;
  this.resetInteractionState?.({finishStroke:true,clearHover:true});
  if(this.frame){root.cancelAnimationFrame?.(this.frame);this.frame=0}
  if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
  if(this._curFrame){root.cancelAnimationFrame?.(this._curFrame);this._curFrame=0}
  if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0;void this.flushAutoSaveDraft?.()}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this._layerOpacityTimer){root.clearTimeout(this._layerOpacityTimer);this._layerOpacityTimer=0}
  if(this._progDrawTimer){root.clearTimeout(this._progDrawTimer);this._progDrawTimer=0}
  if(this._noticeTimer){root.clearTimeout(this._noticeTimer);this._noticeTimer=0}
  if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
  if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
  this._tracksCache=null;
  this.loupeStop?.(.01);this.closeLoupePopover?.();this.stopDonorPreview?.();this.stopGridPreview?.(true);this.closeDonorPopover?.();this.closeStampPerspective?.();
  if(this.overlay)this.overlay.style.display='none';
  this.hideCursorLayer();
  this.unwatchOverlayGeometry();
  this._draftIdentity=null;
  this.bar?.remove();this.toolsEl?.remove();this.layersDock?.remove();this.bar=null;this.toolsEl=null;this.layersDock=null;this.recipeLibDrawer=null;this.recipeLibListEl=null;this.recipeNameInput=null;if(this.scroll)this.scroll.style.display='none';
  for(const c of [this.ed.options.detailCanvas,this.ed.scratchCanvas])if(c?.dataset){delete c.dataset.xwePaintTool;delete c.dataset.xweMorphStarCursor;delete c.dataset.xwePartialCursor;delete c.dataset.xweHoverHit}
  if(typeof document!=='undefined'&&document.documentElement?.dataset.xwePartialDragging!==undefined)delete document.documentElement.dataset.xwePartialDragging;
 }
   dispose() {
     this.unmount();
     this._recipeLibUnsub?.();
     this._recipeLibUnsub = null;
     this.cancelPendingHz();
     this.clearHwCursor(this.ed?.options?.detailCanvas);
     this.bindScratchCanvas(null);
     if (this._loupeBus) {
       const b = this._loupeBus;
       this._loupeBus = null;
       try {
         b.input.disconnect();
         b.center.disconnect();
         b.hp1.disconnect();
         b.hp2.disconnect();
         b.lp1.disconnect();
         b.lp2.disconnect();
         b.makeup.disconnect();
       } catch {}
     }
     this.gridCache = null;
     this.donorPreviewCache.clear();
     if (this._appliedLayerArchives) this._appliedLayerArchives.length = 0;
     if (this.donors?.clear) this.donors.clear();
     if (this.captures) this.captures.length = 0;
     this.warp = null;
     this.warpImg = null;
     this.warpPx = null;
     this._visScratch = null;
     if (this._gridUnsubs) {
       for (const fn of this._gridUnsubs)
         try {
           fn();
         } catch {}
       this._gridUnsubs = [];
     }
     root.removeEventListener?.("xensonar:donor-library-changed", this.onDonorLibChanged);
     root.removeEventListener?.("xensonar:forge:donor-library-state", this.onDonorLibState);
     this._donorAccessUnsub?.();
     this._donorAccessUnsub = null;
     const c = this.ed.options.detailCanvas;
     c?.removeEventListener("pointermove", this.onHover);
     c?.removeEventListener("pointerleave", this.onLeave);
     c?.removeEventListener("wheel", this.onWheel);
     this.listenKeys(false);
     this.overlay?.remove();
     this.overlay = null;
     this.cursorOverlay?.remove();
     this.cursorOverlay = null;
     this.spriteClip?.remove();
     this.spriteClip = null;
     this.spriteEl = null;
     this._spriteBaseEl = null;
     this._starLensCanvas = null;
     this._starPatchCanvas = null;
     this._hwCursorCanvas = null;
     this._hwCursorCache?.clear();
     this._hwCursorCache = null;
     this._spriteInfo = null;
     this._lensState = null;
     this._lensDrawnKey = "";
     this.mirrorClip?.remove();
     this.mirrorClip = null;
     this.mirrorSpriteEl = null;
     this.hzBadgeEl?.remove();
     this.hzBadgeEl = null;
     this.laneLockEl?.remove();
     this.laneLockEl = null;
     this.laneLockBadgeEl = null;
     this.scroll?.remove();
     this.scroll = null;
     this.dropWorker();
     this.session = null;
     live.delete(this);
   }
}
/** host loop / overview play: the preview of an open spectral session instead of its stored asset */
function findForAsset(asset){if(!asset)return null;for(const p of live){const ed=p.ed,s=p.session;if(ed?.activeWorkspace==='scratch')continue;if(asset===ed?.committedAsset||asset===ed?.source?.sourceAsset||asset===s?.baseAsset)return p}return null}
function previewAsset(asset){for(const p of live){const a=p.displayAsset(asset);if(a!==asset)return a}return null}
function needsRender(asset){const p=findForAsset(asset);return !!(p&&p.needsRender())}
async function ensureRendered(asset){const p=findForAsset(asset);if(!p||!p.needsRender())return true;return p.ensureRendered()}
root.__XenSpectralPaint=Object.freeze({create:editor=>new SpectralPaint(editor),_proto:SpectralPaint.prototype,previewAsset,needsRender,ensureRendered,compileStampWarp,defaultStampWarp,mirrorStampWarpData,isStampWarpIdentity,buildLoupeLoopSamples,buildCleanTimbreProfile,stampToPcm,pcmToStamp,ICONS:Object.freeze({...ICONS}),MAX_SEC,TOOLS:Object.freeze(TOOLS.map(t=>t[0]))});
})(typeof window!=='undefined'?window:globalThis);
