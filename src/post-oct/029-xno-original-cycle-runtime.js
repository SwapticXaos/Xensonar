(()=>{'use strict';
// Reuses canonical idle wave donor loaded eagerly via #xen-idle-wave-core (src/rooms/00_idle_wave_donor_p33.js).
const wave=typeof globalThis!=="undefined"?globalThis.__XenIdleWaveDonorP33:null;
if(!wave)return;
const XNO_INTRO_SECONDS=15;
const colors={peak:'#5fe3f7',core:'#d7fbff',body:'rgba(34,211,238,.24)',bodyEdge:'rgba(34,211,238,.08)',noise:'rgba(94,215,240,.42)'};
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches??false;
let /** @type {HTMLDivElement | null} */ overlay=null,/** @type {HTMLElement | null} */ stage=null,/** @type {HTMLCanvasElement | null} */ canvas=null,mask=null,ctx=null,cacheKey='',raf=0,last=0,started=performance.now(),visible=true,frames=0,/** @type {IntersectionObserver | null} */ watcher=null,/** @type {ResizeObserver | null} */ resizeObs=null,layoutDirty=true,cachedW=0,cachedH=0,cachedDpr=1,wasOffline=false,dismissed=false,shuttingDown=false,offTimer=0,powerOn=true;
function stop(){if(raf){cancelAnimationFrame(raf);raf=0}}
function layout(){
 if(!canvas)return false;
 if(!layoutDirty&&ctx&&mask&&cachedW>0&&cachedH>0)return true;
 const box=canvas.getBoundingClientRect();
 if(box.width<2||box.height<2)return false;
 const width=Math.max(1,Math.min(1100,Math.round(box.width))),height=Math.max(8,Math.min(580,Math.round(box.height)));
 const dpr=Math.min(2,window.devicePixelRatio||1),key=`${width},${height},${dpr}`;
 cachedW=width;cachedH=height;cachedDpr=dpr;layoutDirty=false;
 if(key!==cacheKey){
  cacheKey=key;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx=canvas.getContext('2d');
  mask=wave.buildTextMask('NO SIGNAL',width,height,{fill:width<320?.96:.88,capHeight:.78,tracking:width<320?.04:.08});
 }
 return !!ctx&&!!mask;
}
function tick(/** @type {number} */ now){
 raf=0;
 if(powerOn||!overlay||overlay.hidden||document.hidden||!visible||dismissed)return;
 if(!reduced&&now-last<1000/30){schedule();return}
 last=now;
 if(!layout()){if(!reduced)schedule();return}
 const elapsed=Math.max(0,(now-started)/1000);
 const isIntro=elapsed<XNO_INTRO_SECONDS;
 // The letter cycle begins at zero AFTER the entire quiet baseline interval.
 const t=reduced?(isIntro?0:wave.IDLE.sweep+.15):(isIntro?elapsed:elapsed-XNO_INTRO_SECONDS);
 const cycleT=reduced?wave.IDLE.sweep+.15:t%wave.IDLE_CYCLE;
 const head=reduced?1:Math.min(1,cycleT/wave.IDLE.sweep);
 wave.drawTrack({ctx,width:cachedW,height:cachedH,dpr:cachedDpr,time:t,cycleT,head,mode:elapsed<XNO_INTRO_SECONDS?'baseline':'idle',mask,peaks:null,colors,seed:13,gain:1,muted:false,gridXs:[],frame:Math.round(now/33.333)});
 overlay.dataset.phase=isIntro?'baseline':'no-signal';
 frames++;if(!reduced)schedule();
}
function schedule(){if(!powerOn&&!raf&&overlay&&!overlay.hidden&&!document.hidden&&visible&&!dismissed)raf=requestAnimationFrame(tick)}
function shutOff(){
 if(!overlay||overlay.hidden||dismissed)return;
 dismissed=true;shuttingDown=true;stop();
 // 290ms: classic CRT horizontal scanline -> a single luminous dot -> true black.
 overlay.classList.remove('is-black');
 overlay.classList.add('is-switching');
 overlay.setAttribute('aria-label','Turning off display');
 overlay.setAttribute('aria-disabled','true');
 clearTimeout(offTimer);
 offTimer=setTimeout(()=>{
  if(!overlay)return;
  overlay.classList.add('is-black');
  overlay.classList.remove('is-switching');
  overlay.setAttribute('aria-label','Display switched off');
  shuttingDown=false;
 },reduced?0:295);
}
function attach(/** @type {HTMLElement} */ target){
 if(overlay&&overlay.parentElement!==target){stop();watcher?.unobserve(overlay);resizeObs?.disconnect();resizeObs=null;overlay.remove();overlay=null;clearTimeout(offTimer);dismissed=false;shuttingDown=false}
 if(overlay)return;
 overlay=document.createElement('div');
 overlay.className='xno-idle-overlay';overlay.id='xno-idle';
 overlay.setAttribute('role','button');overlay.tabIndex=0;
 overlay.setAttribute('aria-label','NO SIGNAL. Click to switch off this display.');
 overlay.innerHTML='<div class="xno-crt-image"><canvas data-xno-wave="NO SIGNAL" aria-hidden="true"></canvas></div>';
 // Never send the click to the game's canvas or a React power/audio handler.
 for(const type of ['pointerdown','pointerup','mousedown','mouseup','mousemove','pointermove','click','dblclick','contextmenu']){
  overlay.addEventListener(type,event=>{
   event.stopImmediatePropagation();
   if(type==='click'&&/** @type {MouseEvent} */ (event).button===0){event.preventDefault();shutOff()}
   if(type==='contextmenu')event.preventDefault();
  });
 }
 overlay.addEventListener('keydown',event=>{
  if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopImmediatePropagation();shutOff()}
 });
 target.appendChild(overlay);if(overlay instanceof Element)watcher?.observe(overlay);canvas=overlay.querySelector('canvas');mask=ctx=null;cacheKey='';layoutDirty=true;cachedW=0;cachedH=0;started=performance.now();last=0;
 if(typeof ResizeObserver==='function'&&canvas instanceof Element){
  resizeObs=new ResizeObserver(()=>{if(!powerOn){layoutDirty=true;schedule()}});
  resizeObs.observe(canvas);
 }
 schedule();
}
// XNO-09: The React Live Room stage owns this idle display's lifecycle.
// No global subtree observer, 1-second polling, or Canvas/RAF survives Power On.
function onVisibility(){if(powerOn)return;if(document.hidden)stop();else{layoutDirty=true;cacheKey='';schedule()}}
function onResize(){if(powerOn)return;layoutDirty=true;cacheKey='';schedule()}
function dispose(){
 stop();clearTimeout(offTimer);offTimer=0;
 watcher?.disconnect();watcher=null;
 resizeObs?.disconnect();resizeObs=null;
 document.removeEventListener('visibilitychange',onVisibility);
 window.removeEventListener('resize',onResize);
 if(overlay){overlay.remove();overlay=null}
 if(canvas){canvas.width=0;canvas.height=0}
 canvas=null;ctx=null;mask=null;cacheKey='';layoutDirty=true;cachedW=0;cachedH=0;stage=null;
 visible=true;wasOffline=false;dismissed=false;shuttingDown=false;
}
function setPower(nextPowerOn){
 if(nextPowerOn){powerOn=true;dispose();return}
 powerOn=false;
 const main=document.querySelector('[data-xen-play-area]');
 if(!main){dispose();return}
 const target=main.parentElement;
 if(!target){dispose();return}
 const offline=Array.from(target.children).some(n=>n!==overlay&&n.textContent?.trim()==='[ OFFLINE - ENABLE FOR AUDIO & DRIFT ]');
 if(!offline){dispose();return}
 // Duplicate notifications from a React render may not restart the intro or grow owners.
 if(overlay?.isConnected&&stage===target)return;
 dispose();stage=target;powerOn=false;
 if('IntersectionObserver' in window){
  watcher=new IntersectionObserver(es=>{if(powerOn)return;visible=es.some(e=>e.isIntersecting);if(!visible)stop();else schedule()});
 }
 attach(stage);wasOffline=true;
 document.addEventListener('visibilitychange',onVisibility);
 window.addEventListener('resize',onResize,{passive:true});
 document.fonts?.ready?.then(()=>{if(!powerOn){layoutDirty=true;cacheKey='';schedule()}});
}
function detach(){powerOn=true;dispose()}
window.__xnoIdlePrototype={setPower,detach,inspect:()=>({
 offline:!!overlay&&!overlay.hidden,frames,dismissed,shuttingDown,
 cycleSeconds:wave.IDLE_CYCLE,introSeconds:XNO_INTRO_SECONDS,
 phase:overlay?.dataset.phase??'inactive',text:'NO SIGNAL',powerOn,
 rafPending:raf?1:0,hasCachedCanvas:!!(canvas||ctx||mask),hasWatcher:!!watcher,
 intervalActive:false
})};
})();
