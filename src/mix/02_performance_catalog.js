/* UI-HOLD-INTERVAL-01: the Backspace / right-click hold interval (was a fixed octave = 2) */
function __xenHoldF(){return typeof __XenHoldInterval==='undefined'?2:__XenHoldInterval.factor()}
/* ROOM5-10: Psy Lab sounds ("psylab:<patch id>") for the Wave Starter (Enter / left click) and the Keyboard. This eager part only lists the patches and forwards to the lazy
   Room V chunk (LiveHost); the chunk is loaded when a Psy Lab sound is chosen or restored, never when a menu is built. Factory names are listed here so no chunk load is needed
   to open the menu; tests/room5_live_catalog.cjs keeps this list identical to the chunk's FACTORY patches. */
const __XenPsyLab=(()=>{
 const KEY='xensonar.psylab.instruments.v1',PREFIX='psylab:';
 const FACTORY_NAMES=['Liquid Bell','Escher Staircase','Barber Spiral','Chaos Insect','Crystal Cave','Deep Fold Drone','Tritave Ghost','Alien Choir','Velvet Choir','Glass Kalimba','Analog Brass Pad','Breath Flute','Acid Zap Pluck','Nebula Cloud'];
 let /** @type {string | null} */ raw=null,cache=[],readAt=0,cursor=null,raf=0,wheel=1,prevHz=0,arrowAt=-1e9,lastTick=0,octPos=0,sustaining=false,exprLast=1;const deferred=new Set();/* PSY-SUS-01: notes whose key / mouse / gate ended while the Sustain key (´) is held: they keep sounding until it is released *//* PSY-OCT-01: Backspace (octave hold) as a fast glide, 0 = played pitch .. 1 = one octave up */const followers=new Map();
 function tick(){raf=0;if(!followers.size||!cursor){prevHz=0;return}
  const h=host(false),now=performance.now(),dt=Math.min(.1,Math.max(.001,(now-lastTick)/1000||.016));lastTick=now;
  const hz=cursor.hz(),arrows=cursor.arrows(),focus=cursor.focusHz?cursor.focusHz():0;
  /* pitch wheel: the cursor's pitch change counts only from an arrow press until the cursor has settled (free: continuous, Snap: one Grid line per press) */
  if(hz>0&&prevHz>0&&((arrows&&(arrows.up||arrows.down))||now-arrowAt<900))wheel*=hz/prevHz;prevHz=hz>0?hz:prevHz;wheel=Math.max(.25,Math.min(4,wheel));
  const k=1-Math.pow(.65,dt*60);/* the same glide time as the ball of Room V */
  /* PSY-OCT-01: Backspace held = every held Psy Lab note (mouse and keys) glides one octave up fast (~40 ms), released = back; one shared factor, no extra node */
  const oTarget=cursor.octave?.()===true?Math.log2(__xenHoldF()):0;/* octPos = glide position in octaves (log2 of the factor) */octPos+=(oTarget-octPos)*(1-Math.exp(-dt/.04));if(Math.abs(oTarget-octPos)<.002)octPos=oTarget;const oct=Math.pow(2,octPos);
  /* PSY-EXPR-01: B / Left Alt (keyboard expression, Pedal or Knob) = output gain of the Keyboard lane, same mapping as the classic keyboard sound (1 + expression x 2.35), capped at x2 because a Psy Lab voice has less headroom */
  const eg=exprGain();if(h&&Math.abs(eg-exprLast)>.003){exprLast=eg;h.gain('keyboard',eg)}
  if(h)for(const f of followers.values()){let /** @type {number} */ target;
   if(f.mode==='cursor'){if(!(focus>0))continue;
    /* PSY-GRID-01: with Snap the note sits on the Grid tone the screen shows (direct step, like the pad of Room V); free (no Snap) it glides in the log-frequency domain */
    if(cursor.snap?.()===true)f.pos=Math.log2(focus);else f.pos+=(Math.log2(focus)-f.pos)*k;target=Math.pow(2,f.pos)}
   else{const lo=cursor.laneOct?.(f.lane)??1;target=f.base*wheel*(lo/(f.oct0||1))}target*=oct;
   if(target>0&&Math.abs(1200*Math.log2(target/f.last))>.4){f.last=target;h.bend(f.lane,f.keyId,target)}
   /* PSY-X: every held Psy Lab note (mouse or keyboard) follows the cursor's X continuously, like the pad of Room V */
   if(cursor.grad){const g=cursor.grad(),m=law(g.tOn,g.tMode,g.x/g.width);if(Math.abs(m-(f.macro??-1))>.004){f.macro=m;h.macro(f.lane,m)}}}
  raf=requestAnimationFrame(tick)}
 const isId=(/** @type {string} */ id)=>typeof id==='string'&&id.startsWith(PREFIX);
 const exprGain=()=>{const e=cursor?.expression?.();return Number.isFinite(e)?Math.max(.12,Math.min(2,1+e*2.35)):1};
 if(typeof window!=='undefined')window.addEventListener('blur',()=>sustain(false));
 if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)sustain(false)});
 function sustain(/** @type {boolean} */ on){on=!!on;if(on===sustaining)return;sustaining=on;if(!on){const h=host(false);for(const k of deferred){const i=k.indexOf(':');h?.stop(k.slice(0,i),k.slice(i+1),true)}deferred.clear()}}
 /* PSY-X: how far the Live Room's X position (0 left .. 1 right) pushes the Psy Lab pad regulator, following the shape the timbre gradient is set to (rises to the right, falls, peaks in the middle, peaks at the edges); disabled / none = 0 (no push) */
 const law=(/** @type {boolean} */ on,mode,/** @type {number} */ u)=>{if(!on)return 0;u=Number.isFinite(u)?Math.max(0,Math.min(1,u)):0;switch(mode){case'sitar_rise':case'psy_rise':case'wire_to_psy':return u;case'psy_to_wire':return 1-u;case'center_shine':return 1-Math.abs(2*u-1);case'edge_tension':return Math.abs(2*u-1);default:return 0}};
 /* menus are rebuilt on many renders: storage is read at most once per second */
 function entries(){const now=Date.now();if(cache.length&&now-readAt<1000)return cache;readAt=now;let /** @type {string | null} */ s=null;try{s=localStorage.getItem(KEY)}catch{}
  if(s!==raw||!cache.length){raw=s;cache=FACTORY_NAMES.map(n=>({value:PREFIX+'factory:'+n,label:n,hint:'Psy Lab · factory · Live: EQ, Loop-Rec, Particles & Hold Gate-Chop',originLabel:'Psy Lab'}));
   try{const d=s?JSON.parse(s):null;if(d?.format==='xensonar.psylab'&&Array.isArray(d.user))for(const q of d.user.slice(0,500))if(q&&typeof q.id==='string'&&typeof q.name==='string'&&q.id)cache.push({value:PREFIX+q.id,label:String(q.name).slice(0,60),hint:'Psy Lab · saved · Live: EQ, Loop-Rec, Particles & Hold Gate-Chop',originLabel:'Psy Lab'})}catch{}}
  return cache}
 /* LIVE-LANE-01: no watcher for the stems any more: a Psy Lab lane engine enters the lane input of the Live Room like every synth; stems and Loop-Rec see it there */
 let loaded=null;const host=(create=true)=>{if(loaded||!create)return loaded;try{loaded=__xenLoadDeferred('psylab').LiveHost}catch(e){loaded=null}return loaded};
 const chopTimers=new Map();
 const clearChop=(/** @type {string} */ k)=>{const t=chopTimers.get(k);if(t){clearTimeout(t);chopTimers.delete(k)}};
 const pointerCleanups=new Map();
 const clearPointerCleanup=(/** @type {string} */ k)=>{const fn=pointerCleanups.get(k);if(fn){pointerCleanups.delete(k);try{fn()}catch{}}};
 const api=Object.freeze({PREFIX,isId,entries,host,FACTORY_NAMES,
  /* the first Psy Lab note must not wait for the module: load and create the lane's engine as soon as the sound is chosen */
  warm(/** @type {string} */ lane,/** @type {string} */ id){const h=host();if(h&&isId(id))h.prepare(lane,id)},
  /* ROOM5-12: glissando. The shell registers the cursor of the Live Room (frequency of the cursor, arrow keys held); a held Psy Lab note then glides with the cursor:
     Wave Starter note (left mouse held) = the cursor's pitch (drag, or arrow keys); Keyboard notes = their key pitch x the arrow-key glide (a pitch wheel driven by Up / Down).
     The loop runs only while such a note exists (WARM: one requestAnimationFrame per frame, nothing per audio block). */
  bindCursor(c){cursor=c},cursorHz(){return cursor?cursor.hz():0},
  arrowKey(){arrowAt=performance.now()},
  glide(/** @type {string} */ lane,/** @type {string} */ keyId,/** @type {number} */ baseHz,/** @type {string} */ mode){
   if(!followers.size){octPos=cursor?.octave?.()===true?Math.log2(__xenHoldF()):0;prevHz=cursor?cursor.hz():0;arrowAt=-1e9}/* PSY-OCT-01: Backspace already held = the note starts an octave up */
   const f={lane,keyId,base:baseHz,oct0:cursor?.laneOct?.(lane)??1,mode,last:baseHz*Math.pow(2,octPos),pos:Math.log2(baseHz)};followers.set(lane+':'+keyId,f);
   if(!raf)raf=requestAnimationFrame(tick)},
  unglide(lane,keyId){followers.delete(lane+':'+keyId);if(!followers.size)wheel=1},
  law,
  sustain,
  isSustaining:()=>sustaining,
  start(/** @type {string} */ lane,/** @type {string} */ keyId,/** @type {string} */ id,/** @type {number} */ hz,/** @type {number} */ vel,macro){const h=host();const k=lane+':'+keyId;clearChop(k);clearPointerCleanup(k);deferred.delete(k);if(h&&lane==='keyboard'){exprLast=exprGain();h.gain(lane,exprLast,true)}return !!h&&h.start(lane,keyId,id,lane==='particle'?hz:followers.size?hz*Math.pow(2,octPos):cursor?.octave?.()===true?hz*__xenHoldF():hz,vel,macro)},
  chopGate(/** @type {string} */ lane,/** @type {string} */ keyId,/** @type {string} */ id,/** @type {number} */ hz,/** @type {number} */ vel,gateMs,/** @type {number | null | undefined} */ macro,opts){
   const h=host();if(!h)return false;
   const k=lane+':'+keyId;clearChop(k);clearPointerCleanup(k);deferred.delete(k);
   const isPreview=opts?.isPreview===true;
   if(lane==='keyboard'&&!isPreview){exprLast=exprGain();h.gain(lane,exprLast,true)}
   const playHz=(lane!=='particle'&&!isPreview&&cursor?.octave?.()===true)?hz*__xenHoldF():hz;
   const ms=Math.max(35,Math.min(2500,Number.isFinite(gateMs)?gateMs:180));
   if(typeof h.chopGate==='function')return h.chopGate(lane,keyId,id,playHz,vel,ms,macro);
   const ok=h.start(lane,keyId,id,playHz,vel,macro);
   if(ok)chopTimers.set(k,setTimeout(()=>{chopTimers.delete(k);h.stop(lane,keyId,true)},ms));
   return ok;
  },
  stop(/** @type {string} */ lane,/** @type {string} */ keyId,/** @type {boolean=} */ fast,/** @type {boolean=} */ pointerTap){const key=lane+':'+keyId;clearChop(key);clearPointerCleanup(key);followers.delete(key);if(!followers.size)wheel=1;const h=host(false);if(!fast&&sustaining&&lane!=='particle'&&h?.has(lane,keyId)){deferred.add(key);return}deferred.delete(key);h?.stop(lane,keyId,fast===true,pointerTap===true)},
  /** @param {string | undefined} lane */ allOff(lane){for(const k of[...chopTimers.keys()])if(!lane||k.startsWith(lane+':'))clearChop(k);for(const k of[...pointerCleanups.keys()])if(!lane||k.startsWith(lane+':'))clearPointerCleanup(k);for(const k of[...followers.keys()])if(!lane||k.startsWith(lane+':'))followers.delete(k);if(!followers.size)wheel=1;const h=host(false);if(sustaining&&lane!=='particle'&&h){for(const k of h.keys(lane))deferred.add(k);return}for(const k of[...deferred])if(!lane||k.startsWith(lane+':'))deferred.delete(k);h?.allOff(lane)},
  /* a lane that leaves Psy Lab gives its engine back (the chunk is not loaded just to do that) */
  /** @param {string} lane */ drop(lane){for(const k of[...chopTimers.keys()])if(!lane||k.startsWith(lane+':'))clearChop(k);for(const k of[...pointerCleanups.keys()])if(!lane||k.startsWith(lane+':'))clearPointerCleanup(k);for(const k of[...followers.keys()])if(!lane||k.startsWith(lane+':'))followers.delete(k);for(const k of[...deferred])if(!lane||k.startsWith(lane+':'))deferred.delete(k);const h=host(false);h?.drop(lane);if(!lane||(sustaining&&!(h?.status?.().lanes?.length)&&globalThis.__XenLiveHolds?.snapshot?.().sustain!==true))sustaining=false},
  /* Power off: every Psy Lab voice, sustain latch, and tail stops at once */
  panic(){sustaining=false;for(const k of[...chopTimers.keys()])clearChop(k);for(const k of[...pointerCleanups.keys()])clearPointerCleanup(k);followers.clear();deferred.clear();wheel=1;host(false)?.panic()}});
 /* MOD-SYNTH-01: Register Psy Lab into the unified SynthRegistry (Wave Starter, Keyboard, Particles, Thunder/Hold Gate-Chop) */
 if(typeof __XenSynthRegistry!=='undefined'){
  let pSeq=0;
  __XenSynthRegistry.register({
   id:'psylab',label:'Psy Lab',order:40,prefix:PREFIX,builtin:true,directDispatch:true,
   capabilities:{envelope:'sustained',pitchMode:'hz',gainMode:'velocity',supportsScheduledWhen:false,targets:['wave','keyboard','particle'],supportsHoldPattern:true,supportsGlide:true,supportsPan:false,maxParticleVoices:6},
   entries,edit:(lane,id,choose)=>__XenSoundPanel.toggle(lane,id,choose),
   warm:(lane,id)=>api.warm(lane,id),
   trigger(req){
    const rawLane=req.lane||'wave',lane=rawLane==='klaviatur'?'keyboard':rawLane==='wellenstart'?'wave':rawLane,hz=Number(req.hz),vel=req.velocity==null?.8:Number(req.velocity),macro=req.macro,isPreview=req.isPreview===true,hasGate=Number.isFinite(req.gateMs)&&req.gateMs>0;
    if(!Number.isFinite(hz)||hz<=0||!Number.isFinite(vel)||vel<=0)return false;
    if(isPreview){
     const kid=req.keyId||'prev';
     const gateMs=hasGate?req.gateMs:520;
     return api.chopGate(lane,kid,req.id,hz,vel,gateMs,macro,{isPreview:true});
    }
    if(lane==='particle'){
     const kid=req.keyId||('p'+(++pSeq));
     const gateMs=hasGate?req.gateMs:220;
     return api.chopGate('particle',kid,req.id,hz,vel,gateMs,macro);
    }
    if(req.isHoldPulse||hasGate){
     const kid=req.keyId||('h'+(++pSeq));
     const gateMs=hasGate?req.gateMs:Math.max(40,Math.min((req.holdIntervalMs||240)*0.72,420));
     return api.chopGate(lane,kid,req.id,hz,vel,gateMs,macro);
    }
    if(lane==='keyboard'){
     const kid=req.keyId||('hz'+Math.round(hz*100));
     const ok=api.start('keyboard',kid,req.id,hz,vel,macro);
     if(ok)api.glide('keyboard',kid,hz,'wheel');
     return ok;
    }
    if(req.pointer){
     const kid=req.keyId||'mouse';
     const ok=api.start('wave',kid,req.id,hz,vel,macro);
     if(ok){
      api.glide('wave',kid,hz,'cursor');
      if(typeof window!=='undefined'){
       const pk='wave:'+kid;
       clearPointerCleanup(pk);
       const detach=()=>{window.removeEventListener('mouseup',end,true);window.removeEventListener('blur',end)};
       const end=(/** @type {MouseEvent | FocusEvent} */ event)=>{pointerCleanups.delete(pk);detach();api.stop('wave',kid,false,event.type==='mouseup')};
       pointerCleanups.set(pk,detach);
       window.addEventListener('mouseup',end,true);window.addEventListener('blur',end);
      }
     }
     return ok;
    }
    const kid=req.keyId||('w'+(++pSeq));
    return api.chopGate('wave',kid,req.id,hz,vel,600,macro);
   },
   bend:(lane,keyId,hz)=>host(false)?.bend(lane,keyId,hz),
   macro:(lane,v)=>host(false)?.macro(lane,v),
   sustain:on=>api.sustain(on),
   stop:(lane,keyId,opts)=>api.stop(lane,keyId,opts?.fast===true),
   allOff:lane=>api.allOff(lane),
   drop:lane=>api.drop(lane),
   panic:()=>api.panic(),
   bindCursor:c=>api.bindCursor(c),
   arrowKey:()=>api.arrowKey()
  });
 }
 return api;
})();
/* Performance shortcuts read the canonical catalog. History stores IDs only. */
const __XenPerformanceCatalog=(()=>{
 const key='xensonar-performance-recent-sounds-v1',lanes=['particle','wave','keyboard'],listeners=new Set();
 const valid=(/** @type {string} */ id)=>typeof id==='string'&&id.length>0&&id.length<240;
 function read(){let saved;try{saved=JSON.parse(localStorage.getItem(key)||'{}')}catch{}return Object.freeze(Object.fromEntries(lanes.map(lane=>[lane,Object.freeze([...new Set(Array.isArray(saved?.[lane])?saved[lane].filter(valid):[])].slice(0,7))])))}
 let /** @type {Readonly<Record<string, any>>} */ state=read(),regRev=0;
 function notifyAll(){for(const fn of listeners)try{fn()}catch{}}
 function publish(next){if(lanes.every(lane=>next[lane].join('\0')===state[lane].join('\0')))return;state=next;notifyAll()}
 function remember(/** @type {string} */ lane,/** @type {string} */ id){if(!lanes.includes(lane)||!valid(id)||state[lane][0]===id)return;publish(Object.freeze({...state,[lane]:Object.freeze([id,...state[lane].filter(x=>x!==id)].slice(0,7))}));try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null)publish(read())});
 if(typeof __XenSynthRegistry!=='undefined'){
  __XenSynthRegistry.subscribe(()=>{regRev++;state=Object.freeze({...state,__regRev:regRev});notifyAll()});
 }
 function groups(entries=[],includeCurrent=false,/** @type {any[]} */ latest=[],/** @type {any} */ lane=null){
  const effectiveLane=lane||(includeCurrent?'wave':'particle');
  const catalog=new Map();for(const item of entries)if(valid(item?.value)&&!catalog.has(item.value))catalog.set(item.value,item);
  if(includeCurrent&&!catalog.has('entrophon'))catalog.set('entrophon',{value:'entrophon',label:'Current Sound'});
  /* MOD-SYNTH-01: pull dynamic entries from all registered providers targeting this lane (Psy Lab, Desktop VST3/LV2/AU, custom synths) */
  if(typeof __XenSynthRegistry!=='undefined'){
   for(const item of __XenSynthRegistry.entriesFor(effectiveLane))if(valid(item?.value)&&!catalog.has(item.value))catalog.set(item.value,item);
  }else if(includeCurrent){
   for(const item of __XenPsyLab.entries())if(!catalog.has(item.value))catalog.set(item.value,item);
  }
  const family=item=>typeof __XenSynthRegistry!=='undefined'
   ?__XenSynthRegistry.familyOf(item.value,item)
   :(item.groupId==='samples'||item.value.startsWith('sample:')?'Samples':item.value.startsWith('nodal:')?'Nodal':item.value.startsWith('psylab:')?'Psy Lab':item.value==='entrophon'||item.value.startsWith('entrophon:')?'Entrophon':'Classic');
  const result=[],recent=[...new Set(latest)].map(id=>catalog.get(id)).filter(Boolean).slice(0,7);
  if(recent.length)result.push({label:'Latest',entries:recent});
  const ordered=typeof __XenSynthRegistry!=='undefined'
   ?__XenSynthRegistry.listProviders().map(p=>({label:p.label,always:p.alwaysShowGroup===true}))
   :['Classic','Nodal','Entrophon','Psy Lab','Samples'].map(label=>({label,always:label==='Nodal'}));
  const seenLabels=new Set();
  for(const {label,always} of ordered){
   if(seenLabels.has(label))continue;seenLabels.add(label);
   const list=[...catalog.values()].filter(x=>family(x)===label).sort((a,b)=>String(a.label).localeCompare(String(b.label)));
   if(list.length||always)result.push({label,entries:list});
  }
  return result;
 }
 // C11 Entrophon and Wave main outputs currently aggregate voices. Do not
 // route that whole mix to the last triggering particle's private panner.
 function canPan(/** @type {string} */ lane,/** @type {string} */ id){
  if(typeof __XenSynthRegistry!=='undefined')return __XenSynthRegistry.canPan(lane,id);
  if(typeof id!=='string'||id==='entrophon'||id.startsWith('entrophon:')||id.startsWith('psylab:'))return false;
  return id.startsWith('nodal:')||id.startsWith('sample:')||lane==='particle';
 }
 return {key,snapshot:()=>state,subscribe:fn=>(listeners.add(fn),()=>listeners.delete(fn)),remember,groups,canPan};
})();

function __PerformancePan({kind,label,disabled=false}){
 const saved=P.useSyncExternalStore(__XenPan.subscribe,__XenPan.snapshot,__XenPan.snapshot),value=saved[kind]??0;
 const panLane=String(kind||'').startsWith('particle')?'particle':kind;
 const panHint=typeof __XenSynthRegistry!=='undefined'&&__XenSynthRegistry.panHint?__XenSynthRegistry.panHint(panLane):(panLane==='particle'?'Nodal / Samples / Classic':'Nodal / Samples');
 return u.jsxs('label',{className:'xen-performance-pan',children:[u.jsxs('span',{children:[label+' Pan',u.jsx('output',{children:disabled?'—':value===0?'C':(value<0?'L ':'R ')+Math.round(Math.abs(value)*100)})]}),
 u.jsx(__XenRange,{type:'range',min:-1,max:1,step:.01,value,disabled,'aria-label':label+' Pan',title:disabled?('Pan is available for '+panHint+'.'):'Double-click to centre',onChange:e=>__XenPan.set(kind,Number(e.target.value)),onDoubleClick:()=>!disabled&&__XenPan.set(kind,0)})]});
}
