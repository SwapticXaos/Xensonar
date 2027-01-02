/*
 * Spectral Paint (Part 5/5) — Hardware/Fast-Sprite Cursors, Chaos Star Lens, Layer Stack Bridge & Lifecycle Export
 * Sequential class-body slice inside `js-015d2-xen-chunk-wave-spaint` (`source-manifest.json`).
 * Zone: WARM (cursor sprite & lens rendering) + COLD (layer compositing hooks & module exports).
 */
 usesFastSprite(tool=this.tool){return FAST_SPRITE_TOOLS.has(tool)}
 clearHwCursor(/** @type {HTMLCanvasElement | null} */ extraCanvas=null){
  const clearEl=(/** @type {HTMLCanvasElement} */ el)=>{
   const st=el&&el.style;if(!st)return;
   if(typeof st.removeProperty==='function')st.removeProperty('cursor');
   else st.cursor='';
  };
  if(this._hwCursorTarget){clearEl(this._hwCursorTarget);this._hwCursorTarget=null;this._hwCursorKey=''}
  if(extraCanvas&&extraCanvas!==this._hwCursorTarget)clearEl(extraCanvas);
 }
 applyHwCursor(/** @type {HTMLCanvasElement} */ canvas,cssVal,/** @type {string} */ key){
  if(!canvas||!cssVal)return;
  if(this._hwCursorTarget&&this._hwCursorTarget!==canvas)this.clearHwCursor();
  if(this._hwCursorTarget===canvas&&this._hwCursorKey===key)return;
  const st=canvas.style;if(!st)return;
  if(typeof st.setProperty==='function')st.setProperty('cursor',cssVal,'important');
  else st.cursor=cssVal;
  this._hwCursorTarget=canvas;
  this._hwCursorKey=key;
 }
 buildHwCursorCss(info,/** @type {string} */ tool){
  if(!info||info.isLens||!this.spriteEl)return '';
  const cssSize=info.pad*2;
  if(!(cssSize>=8&&cssSize<=124))return '';
  const isStar=tool==='morph'&&info.cm&&info.cm!=='off';
  const cacheKey=`${this._spriteKey}|${isStar?1:0}`;
  if(!this._hwCursorCache)/** @type {Map<any, any> | null} */ this._hwCursorCache=new Map();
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
 ensureSpriteLayers(/** @type {HTMLElement} */ parent){
  if(!this.spriteClip){
   /** @type {HTMLDivElement} */ this.spriteClip=$('div',{class:'xwe-paint-cursor-clip','aria-hidden':'true','data-xwe-paint-cursor-clip':'true'});
   /** @type {HTMLCanvasElement} */ this.spriteEl=$('canvas',{class:'xwe-paint-cursor-sprite','aria-hidden':'true','data-xwe-paint-cursor-sprite':'true'});
   this.spriteClip.append(this.spriteEl);
  }
  if(!this.spriteClip.isConnected||this.spriteClip.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');
   parent.append(this.spriteClip);
   this._spriteClipKey='';
  }
  if(!this.hzBadgeEl)/** @type {HTMLDivElement} */ this.hzBadgeEl=$('div',{class:'xwe-paint-cursor-hz','aria-hidden':'true','data-xwe-paint-cursor-hz':'true'});
  if(!this.hzBadgeEl.isConnected||this.hzBadgeEl.parentElement!==parent)parent.append(this.hzBadgeEl);
 }
 ensureMirrorLayers(/** @type {HTMLElement} */ parent){
  if(!this.mirrorClip){
   /** @type {HTMLDivElement} */ this.mirrorClip=$('div',{class:'xwe-paint-cursor-clip','aria-hidden':'true','data-xwe-paint-mirror-clip':'true'});
   /** @type {HTMLCanvasElement} */ this.mirrorSpriteEl=$('canvas',{class:'xwe-paint-cursor-sprite','aria-hidden':'true','data-xwe-paint-mirror-sprite':'true'});
   this.mirrorClip.append(this.mirrorSpriteEl);
  }
  if(!this.mirrorClip.isConnected||this.mirrorClip.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');
   parent.append(this.mirrorClip);
   this._mirrorClipKey='';
  }
 }
 ensureCursorOverlay(geo){
  const canvas=geo.canvas,/** @type {HTMLElement} */ parent=geo.parent;if(!parent)return null;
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
 traceChaosStar(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ hx,/** @type {number} */ hy,/** @type {number} */ srx,/** @type {number} */ sry){
  const starRay=(/** @type {number} */ ang,/** @type {number} */ tip,/** @type {number} */ neck,/** @type {number} */ bR,/** @type {number} */ bW,/** @type {number} */ sw,/** @type {number} */ base,/** @type {number} */ tcR,/** @type {number} */ tcW)=>{
   const c=Math.cos(ang),s=Math.sin(ang),ucR=neck+(tip-neck)*.08,ucW=sw*1.4;
   const X=(/** @type {number} */ x,/** @type {number} */ y)=>hx+(x*c-y*s)*srx,Y=(/** @type {number} */ x,/** @type {number} */ y)=>hy+(x*s+y*c)*sry;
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
 drawChaosStarLens(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ hx,/** @type {number} */ hy,/** @type {number} */ srx,/** @type {number} */ sry,/** @type {string} */ cm,lensSrc){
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
 drawChaosStarTo(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ hx,/** @type {number} */ hy,/** @type {number} */ srx,/** @type {number} */ sry,/** @type {number} */ k,/** @type {string} */ cm,prof,/** @type {Record<string, any> | null} */ lensSrc=null){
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
 renderCursorSprite(/** @type {string} */ tool,/** @type {number} */ k,/** @type {number} */ ky){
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
  const strokeDual=(/** @type {number} */ lw,/** @type {string} */ col)=>{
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
   const a=r*.5,ay=ry*.5,t=4*dpr,inward=m==='pinch',arrow=(/** @type {number} */ x1,/** @type {number} */ y1,/** @type {number} */ x2,/** @type {number} */ y2)=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);const ang=Math.atan2(y2-y1,x2-x1);ctx.lineTo(x2-t*Math.cos(ang-.5),y2-t*Math.sin(ang-.5));ctx.moveTo(x2,y2);ctx.lineTo(x2-t*Math.cos(ang+.5),y2-t*Math.sin(ang+.5))};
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
 renderMirrorSprite(/** @type {string} */ tool,/** @type {number} */ k,/** @type {number} */ ky){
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
 updateLaneLockGuide(geo,/** @type {Xen.WaveDocument} */ doc,/** @type {number} */ cx,/** @type {number} */ cy){
  if(!this._spaceHeld||this.laneLock==null){this.hideLaneLock();return}
  const /** @type {HTMLElement} */ parent=geo.parent,rect=geo.rect,stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height;
  const ln=stereo?clamp(this.laneLock,0,1):0,topY=ln*laneH,botY=topY+laneH;
  if(!this.laneLockEl){
   /** @type {HTMLDivElement} */ this.laneLockEl=$('div',{class:'xwe-paint-lane-lock','aria-hidden':'true','data-xwe-paint-lane-lock':'true'});
   /** @type {HTMLSpanElement} */ this.laneLockBadgeEl=$('span',{class:'xwe-paint-lane-lock-badge'});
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
 drawCursorOverlay(/** @type {CanvasGeometry | null} */ geoHint=null){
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
 updateCursorImmediate(/** @type {CanvasGeometry | null} */ geoHint=null,forceLens=false){
  const ed=this.ed,doc=ed.doc,canvas=this.targetCanvas();
  const onResizeEdge=!this.isScratch()&&ed.options.detailCanvas?.dataset?.xweWorkspaceEdge==='true'&&!this.stroke;
  const show=!!(this.hover&&this.painting()&&!onResizeEdge&&this.spectral()&&ed.overlay&&doc&&canvas);
  if(!show){this.hideCursorLayer();return}
  const geo=geoHint&&geoHint.canvas===canvas&&geoHint.rect?.width>0?geoHint:this.cachedGeo();
  if(!geo||!geo.parent||!(geo.rect?.width>0&&geo.rect?.height>0)){this.hideCursorLayer();return}
  const rect=geo.rect,parent=geo.parent,{x:hoverX,y:hoverY}=/** @type {import('../ts/wave/spectralPaint').HoverPoint} */ (this.hover),cx=hoverX-rect.left,cy=hoverY-rect.top;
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
 drawCursor(/** @type {CanvasRenderingContext2D} */ ctx,rect,/** @type {number} */ k,/** @type {number} */ ky,/** @type {number} */ W,/** @type {number} */ H,skipLaneLock=false){
  const hover=/** @type {import('../ts/wave/spectralPaint').HoverPoint} */ (this.hover),doc=this.ed.doc,hx=(hover.x-rect.left)*k,hy=(hover.y-rect.top)*ky,r=this.size*k,ry=this.size*ky,tool=this.tool,core=P();
  const activeLane=this.stroke?this.stroke.lane:this.laneLock;
  const g=this.geometry(hover.x,hover.y,activeLane,rect),R=core.ROWS;
  const ext=this.toolExtentPx(rect),exW=Math.max(r,ext.rx*k),exH=Math.max(ry,ext.ry*ky);
  if(hx<-exW||hx>W+exW||hy<-exH||hy>H+exH)return;
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;
  const laneTop=(g.lane*g.laneH)*ky,lanePixH=g.laneH*ky,yOfU=(/** @type {number} */ u)=>laneTop+(1-(u-this.fv().lo)/(this.fv().hi-this.fv().lo))*lanePixH;
  const clipToLane=(/** @type {number} */ lane)=>{if(!g.stereo)return;ctx.beginPath();ctx.rect(0,(lane*g.laneH)*ky,W,lanePixH);ctx.clip()};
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
   const pl=this.stampPlace(g,hover.shift),st=this.stamp,x=this.stampXf,img=this.ghostImage(),soft=clamp(this.stampSoft,0,1),cw=pl.cw;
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
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);ctx.globalAlpha=hover.alt?.55:.8;
   if(img){
    if(cw.identity)ctx.drawImage(img,-st.width/2,-st.height/2);
    else ctx.drawImage(img,cw.minX*st.width,cw.minY*st.height,(cw.maxX-cw.minX)*st.width,(cw.maxY-cw.minY)*st.height);
   }
   ctx.restore();
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);
   traceStampOutline();
   ctx.restore();
   ctx.strokeStyle=hover.alt?'rgba(244,63,94,.95)':(cw.identity?'rgba(255,255,255,.85)':'rgba(103,232,249,.92)');ctx.setLineDash([5*k,3*k]);ctx.stroke();
   if(soft>.01&&soft<.99){
    ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);ctx.beginPath();
    if(cw.identity){
     const iw=st.width*(1-soft),ih=st.height*(1-soft);
     ctx.rect(-iw/2,-ih/2,iw,ih);
    }else{
     const lo=soft*.5,hi=1-lo,seg=18,pt={x:0,y:0};
     let first=true;
     const push=(/** @type {number} */ u,/** @type {number} */ v)=>{cw.forward(u,v,pt);const px=pt.x*st.width,py=pt.y*st.height;if(first){ctx.moveTo(px,py);first=false}else ctx.lineTo(px,py)};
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
    ctx.strokeStyle=hover.alt?'rgba(244,63,94,.85)':'rgba(255,255,255,.85)';ctx.stroke();ctx.restore();
   }
   ctx.setLineDash([]);
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';ctx.fillText((hover.alt?'carve · ':'')+st.name+(cw.identity?'':' · warped')+(hover.shift?' · original pitch':'')+(soft>.01?' · soft '+Math.round(soft*100)+' %':''),clamp(hx+8*k,6*k,Math.max(6*k,W-150*k)),clamp(cy-6*k,14*ky,H-4*ky));
   drawLaneLockGuide();ctx.restore();return;
  }
  if(tool==='clone'){const sr=doc.sampleRate,v=this.activeViewport(),span=Math.max(1,v.end-v.start),f=this.fv();let off=this.stroke?.off||this.cloneOff;
   const uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,fEff=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame;
   if(!this.stroke)off=this.cloneOffset(g,'hover',!!hover.alt);
   ctx.save();clipToLane(g.lane);
   if(this.cloneMode==='clone'&&this.cloneShape==='lasso'){/* CLONE-LASSO-01: the traced shape at the source (dashed) and where it lands (solid) */
    const X=fr=>(fr-v.start)/span*W,path=(pts,/** @type {number} */ df,/** @type {number} */ du)=>{ctx.beginPath();pts.forEach((q,i)=>{const x=X(q.frame+df),y=yOfU(q.u+du);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath()};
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
   const fmtHz=(/** @type {number} */ hz)=>hz>=1000?(hz/1000).toFixed(2)+' kHz':hz.toFixed(1)+' Hz';
   const drawBadge=(/** @type {string} */ text,/** @type {number} */ bx,/** @type {number} */ by,/** @type {string} */ accent,/** @type {string} */ border)=>{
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
   const drawVertArrows=(/** @type {number} */ cx,/** @type {number} */ cy,/** @type {string} */ color)=>{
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
   }else if(hover.alt){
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
   const f=this.fv(),uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,uStart=this.stroke?(g.laneLocked&&Number.isFinite(this.stroke.start.uRaw)?this.stroke.start.uRaw:this.stroke.start.u):uEff,u0=hover.shift&&this.stroke?uStart:uEff;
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
   const a=r*.5,ay=ry*.5,t=4*k,m=this.morphMode,inward=m==='pinch',ax=hover.shift?'vert':(this.morphAxis||'free'),arrow=(/** @type {number} */ x1,/** @type {number} */ y1,/** @type {number} */ x2,/** @type {number} */ y2)=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);const ang=Math.atan2(y2-y1,x2-x1);ctx.lineTo(x2-t*Math.cos(ang-.5),y2-t*Math.sin(ang-.5));ctx.moveTo(x2,y2);ctx.lineTo(x2-t*Math.cos(ang+.5),y2-t*Math.sin(ang+.5))};
   if(m==='push'&&ax==='free'){
    const cm=this.morphCursor||'complement';
    if(cm!=='off'){
     const srx=Math.min(r*.74,Math.max(r*.52,36*k)),sry=srx*(ry/Math.max(1e-6,r));
     const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise';
     this.drawChaosStarTo(ctx,hx,hy,srx,sry,k,cm,prof,{canvas:this.targetCanvas(),overlay:this.overlay,cx:hover.x-rect.left,cy:hover.y-rect.top,rect,dprX:k,dprY:ky});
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
 ensureSessionLayers(/** @type {import('../ts/wave/spectralPaint').PaintSession | null} */ s){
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
 markCompDirty(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,/** @type {number} */ c0,/** @type {number} */ c1){
  if(!s)return;
  if(!s.compFields){s.compKey='';s.compStructKey='';s.compDirty=null;return}
  const al=this.activeLayer(s),off=al?(al.offsetCols|0):0,M=s.lay.frames;
  const a=Math.max(0,(c0|0)+off),b=Math.min(M-1,(c1|0)+off);
  s.compKey='';
  if(a>b)return;
  if(s.compDirty){s.compDirty.c0=Math.min(s.compDirty.c0,a);s.compDirty.c1=Math.max(s.compDirty.c1,b)}
  else s.compDirty={c0:a,c1:b};
 }
 /**
  * @overload
  * @param {PaintSession} s
  * @returns {import('../ts/wave/wave').SpectralPaintLayerFields}
  */
 /**
  * @overload
  * @param {PaintSession | null} [s]
  * @returns {import('../ts/wave/wave').SpectralPaintLayerFields | null}
  */
 /** @param {PaintSession | null} [s] */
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
 snapshotLayerStack(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s){
  const layApi=LAY();
  if(!s?.layers?.length||!layApi)return null;
  return {
   activeLayerId:s.activeLayerId,
   layers:s.layers.map(l=>({...l,fields:layApi.cloneFields(l.fields)})),
  };
 }
 pushLayerOpUndo(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,/** @type {string} */ label,beforeSnap){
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
 invalidateLayerComposite(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,{immediate=true,status=''}={}){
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
     this._appliedLayerArchives.clear();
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
     this.spriteClip = /** @type {any} */ (null);
     this.spriteEl = /** @type {any} */ (null);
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
     this.mirrorClip = /** @type {any} */ (null);
     this.mirrorSpriteEl = /** @type {any} */ (null);
     this.hzBadgeEl?.remove();
     this.hzBadgeEl = /** @type {any} */ (null);
     this.laneLockEl?.remove();
     this.laneLockEl = /** @type {any} */ (null);
     this.laneLockBadgeEl = /** @type {any} */ (null);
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
root.__XenSpectralPaint=Object.freeze({create:editor=>new SpectralPaint(editor),previewAsset,needsRender,ensureRendered,compileStampWarp,defaultStampWarp,mirrorStampWarpData,isStampWarpIdentity,buildLoupeLoopSamples,buildCleanTimbreProfile,stampToPcm,pcmToStamp,ICONS:Object.freeze({...ICONS}),MAX_SEC,TOOLS:Object.freeze(TOOLS.map(t=>t[0]))});
})(/** @type {Window & typeof globalThis} */ (typeof window!=='undefined'?window:globalThis));
