/* MOD-SYNTH-01: Unified modular synthesizer registry (__XenSynthRegistry).
   Single canonical contract for built-in synth families (Classic, Nodal, Entrophon, Psy Lab, Samples),
   Desktop VST3 / LV2 / AU instruments (via polyphonic microtonal MPE), and any future custom synths.
   Any provider registered here automatically appears in Wave Starter, Keyboard, and Particle sound selectors,
   supports Thunder Mode & Hold-Pattern-Plan (including rhythmic gate-chopping for sustained / MPE voices),
   and participates in unified warming, glissando, sustain, lane cleanup, and panic lifecycles. */
const __XenSynthRegistry=(()=>{
 /** @typedef {import('../ts/live/synthRegistry').SynthProvider} SynthProvider */
 /** @typedef {import('../ts/live/synthRegistry').SynthProviderSpec} SynthProviderSpec */
 /** @typedef {import('../ts/live/synthRegistry').SynthCursor} SynthCursor */
 /** @typedef {import('../ts/live/synthRegistry').DirectTrigger} DirectTrigger */
 const ALL_LANES=Object.freeze(['wave','keyboard','particle']);
 /** @type {Map<string, SynthProvider>} */
 const providers=new Map();
 /** @type {Set<() => void>} */
 const listeners=new Set();
 let revision=0;
 let /** @type {SynthCursor | null} */ cursorApi=null;

 const notify=()=>{revision++;for(const fn of listeners){try{fn()}catch{}}};
 const {songSounds}=__XenTs_songSounds;
 songSounds.subscribe(replaced=>{if(replaced)notify()});
 /** @type {(value: any, lowest: number, highest: number) => number} not a number = the lowest */
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo));

 /* Exact Hz or PitchSpec -> MIDI note + 14-bit MPE pitch-bend conversion.
    Works for any tuning system (JI, 19/22/31-EDO, Bohlen-Pierce, custom ratios). */
 /** @param {any} hz Hz, or a PitchSpec @param {number} [bendRangeSemitones] */
 function hzToMpe(hz,bendRangeSemitones=48){
  const contracts=typeof globalThis!=='undefined'?globalThis.__XenContracts:null;
  if(contracts&&typeof contracts.pitchToMpe==='function'){
   return contracts.pitchToMpe(hz,bendRangeSemitones);
  }
  const rawHz=(hz&&typeof hz==='object'&&Number.isFinite(hz.hz))?hz.hz:hz;
  const f=Number.isFinite(rawHz)&&rawHz>0?rawHz:440;
  const range=Math.max(1,Math.min(96,Number.isFinite(bendRangeSemitones)?bendRangeSemitones:48));
  const midiFloat=69+12*Math.log2(f/440);
  const note=clamp(Math.round(midiFloat),0,127);
  const semitoneOffset=midiFloat-note;
  const normalized=clamp(semitoneOffset/range,-1,1);
  const bend14=clamp(Math.round(8192+normalized*8191),0,16383);
  const bendSigned=bend14-8192;
  const actualSemitones=note+(bendSigned/8191)*range;
  const centsError=(actualSemitones-midiFloat)*100;
  return {note,bend14,bendSigned,semitoneOffset,range,centsError};
 }

 /* A02: Reversible Classic Direct Dispatch Pilot (default off).
    Allows shadow verification or single-lane direct dispatch through __XenSynthRegistry
    with strict single-voice-per-trigger ledger and idempotent stop/allOff/panic. */
 /** @type {import('../ts/live/synthRegistry').ClassicPilot} */
 const classicDirectPilot={
  enabled:false,
  shadow:false,
  lane:'keyboard',
  dispatch:null,
  activeVoices:new Map(),
  stats:{directTriggers:0,shadowChecks:0,shadowMismatches:0,stops:0,allOffs:0,panics:0,doubleTriggerPrevented:0}
 };
 /** @param {string} [lane] */
 function normalizeLane(lane){
  return lane==='klaviatur'?'keyboard':lane==='wellenstart'?'wave':(lane||'wave');
 }
 /** @param {import('../ts/live/synthRegistry').ClassicPilotSettings} cfg */
 function setClassicDirectPilot(cfg){
  if(!cfg||typeof cfg!=='object')return getClassicDirectPilotStats();
  if(typeof cfg.enabled==='boolean')classicDirectPilot.enabled=cfg.enabled;
  if(typeof cfg.shadow==='boolean')classicDirectPilot.shadow=cfg.shadow;
  if(typeof cfg.lane==='string'&&cfg.lane.trim())classicDirectPilot.lane=normalizeLane(cfg.lane.trim());
  if(cfg.dispatch===null||typeof cfg.dispatch==='function')classicDirectPilot.dispatch=cfg.dispatch;
  if(cfg.resetStats){
   classicDirectPilot.stats={directTriggers:0,shadowChecks:0,shadowMismatches:0,stops:0,allOffs:0,panics:0,doubleTriggerPrevented:0};
   classicDirectPilot.activeVoices.clear();
  }
  if(!classicDirectPilot.enabled){
   for(const stopFn of classicDirectPilot.activeVoices.values()){try{if(typeof stopFn==='function')stopFn()}catch{}}
   classicDirectPilot.activeVoices.clear();
  }
  notify();
  return getClassicDirectPilotStats();
 }
 function getClassicDirectPilotStats(){
  return Object.freeze({
   enabled:classicDirectPilot.enabled,
   shadow:classicDirectPilot.shadow,
   lane:classicDirectPilot.lane,
   activeVoices:classicDirectPilot.activeVoices.size,
   stats:Object.freeze({...classicDirectPilot.stats})
  });
 }

 /** @param {SynthProviderSpec} spec @returns {SynthProvider} */
 function normalizeProvider(spec){
  if(!spec||typeof spec.id!=='string'||!spec.id.trim())throw new TypeError('Synth provider requires a non-empty string id');
  const id=spec.id.trim();
  const prefix=typeof spec.prefix==='string'&&spec.prefix.length?spec.prefix:null;
  const /** @type {NonNullable<SynthProviderSpec['capabilities']>} */ caps=spec.capabilities&&typeof spec.capabilities==='object'?spec.capabilities:{};
  const targets=Array.isArray(caps.targets)&&caps.targets.length
   ?Object.freeze(caps.targets.filter(t=>typeof t==='string'))
   :ALL_LANES;
  const match=typeof spec.match==='function'
   ?spec.match
   :(soundId=>typeof soundId==='string'&&prefix!==null&&soundId.startsWith(prefix));
  return Object.freeze({
   id,
   label:typeof spec.label==='string'&&spec.label.trim()?spec.label.trim():id,
   order:Number.isFinite(spec.order)?/** @type {number} */ (spec.order):100,
   prefix,
   builtin:spec.builtin===true,
   directDispatch:spec.directDispatch===true||(typeof spec.trigger==='function'&&spec.builtin!==true),
   alwaysShowGroup:spec.alwaysShowGroup===true,
   capabilities:Object.freeze({
    envelope:caps.envelope==='sustained'||caps.envelope==='gated'?'sustained'===caps.envelope?'sustained':'gated':'oneshot',
    pitchMode:caps.pitchMode==='mpe'?'mpe':'hz',
    gainMode:caps.gainMode==='lane-gain'?'lane-gain':'velocity',
    targets,
    supportsHoldPattern:caps.supportsHoldPattern!==false,
    supportsGlide:caps.supportsGlide===true,
    supportsPan:caps.supportsPan,
    maxParticleVoices:Number.isFinite(caps.maxParticleVoices)&&/** @type {number} */ (caps.maxParticleVoices)>0?Math.floor(/** @type {number} */ (caps.maxParticleVoices)):0
   }),
   match,
   entries:typeof spec.entries==='function'?spec.entries:null,
   warm:typeof spec.warm==='function'?spec.warm:null,
   trigger:typeof spec.trigger==='function'?spec.trigger:null,
   bend:typeof spec.bend==='function'?spec.bend:null,
   macro:typeof spec.macro==='function'?spec.macro:null,
   sustain:typeof spec.sustain==='function'?spec.sustain:null,
   stop:typeof spec.stop==='function'?spec.stop:null,
   allOff:typeof spec.allOff==='function'?spec.allOff:null,
   drop:typeof spec.drop==='function'?spec.drop:null,
   panic:typeof spec.panic==='function'?spec.panic:null,
   bindCursor:typeof spec.bindCursor==='function'?spec.bindCursor:null,
   syncVolumes:typeof spec.syncVolumes==='function'?spec.syncVolumes:null,
   arrowKey:typeof spec.arrowKey==='function'?spec.arrowKey:null,
   /* opens the synth's own sound editor over the Live Room: edit(lane, soundId, choose) */
   edit:typeof spec.edit==='function'?spec.edit:null,
   canonicalId:typeof spec.canonicalId==='function'?spec.canonicalId:null,
   songSound:typeof spec.songSound==='function'?spec.songSound:null
  });
 }

 /** @param {SynthProviderSpec} spec */
 function register(spec){
  const p=normalizeProvider(spec);
  providers.set(p.id,p);sorted=null;
  if(cursorApi&&p.bindCursor){try{p.bindCursor(cursorApi)}catch{}}
  notify();
  return ()=>unregister(p.id);
 }

 /** @param {string} id */
 function unregister(id){
  const existing=providers.get(id);
  if(!existing)return false;
  try{existing.panic?.()}catch{}
  providers.delete(id);sorted=null;
  notify();
  return true;
 }

 /* asked for every particle hit, so it is sorted only when a family comes or goes */
 let /** @type {SynthProvider[] | null} */ sorted=null;
 function listProviders(){
  return sorted??=[...providers.values()].sort((a,b)=>a.order-b.order||a.label.localeCompare(b.label));
 }

 /** Family that plays a sound. Classic if nobody claims it.
  @param {any} soundId @param {any} [item] its entry in a list @returns {SynthProvider | null} */
 function resolve(soundId,item){
  const list=listProviders();
  let fallback=null;
  for(const p of list){
   if(p.id==='classic'){fallback=p;continue}
   try{if(p.match(soundId,item))return p}catch{}
  }
  return fallback||providers.get('classic')||null;
 }

 /** @param {any} soundId @param {any} [item] */
 function familyOf(soundId,item){
  if(item&&item.groupId==='samples')return providers.get('sample')?.label||'Samples';
  const p=resolve(soundId,item);
  return p?p.label:'Classic';
 }

 /** @param {any} soundId @param {any} [item] */
 function getCapabilities(soundId,item){
  const p=resolve(soundId,item);
  return p?p.capabilities:null;
 }

 /** @param {any} soundId */
 function canonicalId(soundId){
  if(typeof soundId!=='string'||!soundId)return soundId;
  const p=resolve(soundId);
  if(p&&p.canonicalId){try{const c=p.canonicalId(soundId);if(typeof c==='string'&&c)return c}catch{}}
  return soundId;
 }

 /** @param {any} soundId @param {string} [lane] */
 function supportsTarget(soundId,lane){
  const p=resolve(soundId);
  if(!p)return true;
  if(!lane)return true;
  const norm=lane==='klaviatur'?'keyboard':lane==='wellenstart'?'wave':lane;
  return p.capabilities.targets.includes(norm);
 }

 /** @param {any} soundId */
 function supportsHold(soundId){
  const p=resolve(soundId);
  return p?p.capabilities.supportsHoldPattern!==false:true;
 }

 /** Does its family play this sound by itself?
  @param {any} soundId @param {string} [lane] */
 function isDirectProvider(soundId,lane){
  const p=resolve(soundId);
  if(p&&p.directDispatch&&typeof p.trigger==='function')return true;
  if(p&&p.id==='classic'&&classicDirectPilot.enabled&&!classicDirectPilot.shadow&&typeof classicDirectPilot.dispatch==='function'){
   if(!lane||normalizeLane(lane)===classicDirectPilot.lane)return true;
  }
  return false;
 }

 /** @param {string} lane @param {any} soundId */
 function canPan(lane,soundId){
  if(typeof soundId!=='string'||!soundId)return lane==='particle';
  const p=resolve(soundId);
  if(!p)return lane==='particle';
  const sp=p.capabilities.supportsPan;
  if(typeof sp==='function')return !!sp(lane,soundId);
  if(typeof sp==='boolean')return sp;
  return lane==='particle';
 }

 /** Families that can pan, as text for a tooltip.
  @param {string} lane */
 function panHint(lane){
  const norm=lane==='klaviatur'?'keyboard':lane==='wellenstart'?'wave':(lane||'wave');
  const /** @type {string[]} */ names=[];
  for(const p of listProviders()){
   if(!p.capabilities.targets.includes(norm))continue;
   const sp=p.capabilities.supportsPan;
   const ok=typeof sp==='function'?!!sp(norm,''):sp===true;
   if(ok&&!names.includes(p.label))names.push(p.label);
  }
  return names.length?names.join(' / '):(norm==='particle'?'Nodal / Samples / Classic':'Nodal / Samples');
 }

 /** @param {string} lane */
 function entriesFor(lane){
  const norm=lane==='klaviatur'?'keyboard':lane==='wellenstart'?'wave':(lane||'wave');
  const /** @type {import('../ts/live/synthRegistry').SynthEntry[]} */ out=[];
  for(const p of listProviders()){
   if(!p.entries)continue;
   if(!p.capabilities.targets.includes(norm))continue;
   try{
    const list=p.entries({lane:norm});
    if(!Array.isArray(list))continue;
    const known=new Set();
    for(const item of list)if(item&&typeof item.value==='string'){known.add(item.value);out.push(item)}
    // Sounds that only the open song has. Classic lists them itself.
    if(p.prefix&&p.songSound)for(const [value,sound] of songSounds.entries(p.prefix))
     if(!known.has(value))out.push({value,label:sound.name+' · Song',hint:p.label+' · from the open song',originLabel:p.label});
   }catch{}
  }
  return out;
 }

 /** The synth sounds of a song (src/ts/live/songSounds.ts). Without `library` only what an open song brought along:
  enough for the copy this browser keeps of its own work, where the library is the same anyway and may be newer.
  @param {Record<string, unknown>} lanes settings by lane @param {boolean} library
  @returns {import('../ts/live/songSounds').SongSounds} */
 function captureSongSounds(lanes,library){
  if(!library)return {version:1,sounds:Object.fromEntries(songSounds.entries())};
  const /** @type {import('../ts/live/songSounds').SongSounds['sounds']} */ sounds={};
  for(const [lane,settings] of Object.entries(lanes))for(const text of __XenTs_songSounds.textsIn(settings)){
   const p=text?resolve(text):null;
   if(!p?.songSound)continue;
   const sound=p.songSound(lane,text);
   if(sound)sounds[sound.id]={name:sound.name,params:sound.params};
   else if(p.prefix)console.warn('[XenSonar] The song uses a sound that is not in the library:',text);
  }
  return __XenTs_songSounds.normalizeSongSounds({version:1,sounds});
 }

 /** @param {string} lane @param {any} soundId */
 function warm(lane,soundId){
  const p=resolve(soundId);
  if(p&&p.warm){try{return p.warm(lane,soundId)}catch{}}
  return false;
 }

 /** Every other family gives back what it holds for this lane.
  @param {string} lane @param {string | null} [activeSoundId] */
 function dropExcept(lane,activeSoundId){
  const active=activeSoundId?resolve(activeSoundId):null;
  for(const p of providers.values()){
   if(p===active)continue;
   if(p.drop){try{p.drop(lane)}catch{}}
  }
 }

 /** @param {DirectTrigger} req */
 function trigger(req){
  if(!req||typeof req.id!=='string')return false;
  const p=resolve(req.id);
  if(p&&p.id==='classic'){
   const lane=normalizeLane(req.lane||'wave');
   const contracts=typeof globalThis!=='undefined'?globalThis.__XenContracts:null;
   const resolvedHz=(contracts&&typeof contracts.pitchToHz==='function'&&req.pitchSpec)
    ?contracts.pitchToHz(req.pitchSpec)
    :(Number.isFinite(req.hz)&&req.hz>0?req.hz:440);
   if(classicDirectPilot.shadow&&lane===classicDirectPilot.lane){
    classicDirectPilot.stats.shadowChecks++;
    if(!(Number.isFinite(resolvedHz)&&resolvedHz>0))classicDirectPilot.stats.shadowMismatches++;
    return false;
   }
   if(classicDirectPilot.enabled&&!classicDirectPilot.shadow&&lane===classicDirectPilot.lane&&typeof classicDirectPilot.dispatch==='function'){
    const voiceKey=lane+':'+String(req.keyId??req.id);
    if(classicDirectPilot.activeVoices.has(voiceKey)){
     const prevStop=classicDirectPilot.activeVoices.get(voiceKey);
     classicDirectPilot.activeVoices.delete(voiceKey);
     classicDirectPilot.stats.doubleTriggerPrevented++;
     try{if(typeof prevStop==='function')prevStop()}catch{}
    }
    try{
     const handle=classicDirectPilot.dispatch({...req,lane,hz:resolvedHz});
     if(handle===false)return false;
     const stopFn=typeof handle==='function'?handle:(handle&&typeof handle.stop==='function'?()=>handle.stop():null);
     classicDirectPilot.activeVoices.set(voiceKey,stopFn);
     classicDirectPilot.stats.directTriggers++;
     return true;
    }catch{return false}
   }
  }
  if(!p||!p.trigger)return false;
  const note=__XenTs_directSynthAdapter.normalizeTrigger(req);
  if(!note)return false;
  try{return !!p.trigger(note)}catch{return false}
 }

 /** @param {string} lane @param {string} keyId @param {number} hz @param {string} [soundId] without it: all families */
 function bend(lane,keyId,hz,soundId){
  if(soundId){const p=resolve(soundId);if(p?.bend){try{p.bend(lane,keyId,hz)}catch{}}return}
  for(const p of providers.values()){if(p.bend){try{p.bend(lane,keyId,hz)}catch{}}}
 }

 /** @param {string} lane @param {number} value @param {string} [soundId] without it: all families */
 function macro(lane,value,soundId){
  if(soundId){const p=resolve(soundId);if(p?.macro){try{p.macro(lane,value)}catch{}}return}
  for(const p of providers.values()){if(p.macro){try{p.macro(lane,value)}catch{}}}
 }

 /** @param {any} on */
 function sustain(on){
  for(const p of providers.values()){if(p.sustain){try{p.sustain(!!on)}catch{}}}
 }

 /** @param {string} lane @param {string} keyId @param {{ fast?: boolean }} [opts] */
 function stop(lane,keyId,opts){
  const norm=normalizeLane(lane||'wave');
  const voiceKey=norm+':'+String(keyId??'');
  if(classicDirectPilot.activeVoices.has(voiceKey)){
   const stopFn=classicDirectPilot.activeVoices.get(voiceKey);
   classicDirectPilot.activeVoices.delete(voiceKey);
   classicDirectPilot.stats.stops++;
   try{if(typeof stopFn==='function')stopFn(opts)}catch{}
  }
  for(const p of providers.values()){if(p.stop){try{p.stop(lane,keyId,opts)}catch{}}}
 }

 /** @param {string} [lane] */
 function allOff(lane){
  const norm=lane?normalizeLane(lane):null;
  for(const [voiceKey,stopFn] of [...classicDirectPilot.activeVoices.entries()]){
   if(norm&&!voiceKey.startsWith(norm+':'))continue;
   classicDirectPilot.activeVoices.delete(voiceKey);
   try{if(typeof stopFn==='function')stopFn()}catch{}
  }
  if(classicDirectPilot.enabled||classicDirectPilot.shadow)classicDirectPilot.stats.allOffs++;
  for(const p of providers.values()){if(p.allOff){try{p.allOff(lane)}catch{}}}
 }

 function panic(){
  for(const stopFn of classicDirectPilot.activeVoices.values()){
   try{if(typeof stopFn==='function')stopFn()}catch{}
  }
  classicDirectPilot.activeVoices.clear();
  if(classicDirectPilot.enabled||classicDirectPilot.shadow)classicDirectPilot.stats.panics++;
  for(const p of providers.values()){if(p.panic){try{p.panic()}catch{}}}
 }

 /** @param {SynthCursor | null} api */
 function bindCursor(api){
  cursorApi=api||null;
  for(const p of providers.values()){if(p.bindCursor){try{p.bindCursor(cursorApi)}catch{}}}
 }

 function arrowKey(){
  for(const p of providers.values()){if(p.arrowKey){try{p.arrowKey()}catch{}}}
 }

 function syncVolumes(){
  for(const p of providers.values()){if(p.syncVolumes){try{p.syncVolumes()}catch{}}}
 }

 /* ---------- Built-in core family providers ---------- */
 /* SOUND-PANEL-01: every family shows its sounds in the same small window */
 const openPanel=(/** @type {string} */ lane,/** @type {string} */ id,/** @type {(id: string) => void} */ choose)=>__XenSoundPanel.toggle(lane,id,choose);
 register({
  id:'classic',label:'Classic',order:10,builtin:true,
  capabilities:{envelope:'oneshot',pitchMode:'hz',targets:ALL_LANES,supportsHoldPattern:true,supportsPan:lane=>lane==='particle'},
  match:()=>true,entries:()=>__XenClassicSounds.entries(),edit:openPanel,songSound:(lane,text)=>__XenClassicSounds.songSound(lane,text)
 });
 register({
  id:'nodal',label:'Nodal',order:20,prefix:'nodal:',builtin:true,alwaysShowGroup:true,
  capabilities:{envelope:'oneshot',pitchMode:'hz',targets:ALL_LANES,supportsHoldPattern:true,supportsPan:true},edit:openPanel
 });
 register({
  id:'entrophon',label:'Entrophon',order:30,prefix:'entrophon:',builtin:true,
  capabilities:{envelope:'oneshot',pitchMode:'hz',targets:ALL_LANES,supportsHoldPattern:true,supportsPan:false},
  match:id=>id==='entrophon'||(typeof id==='string'&&id.startsWith('entrophon:')),edit:openPanel
 });
 register({
  id:'sample',label:'Samples',order:50,prefix:'sample:',builtin:true,
  capabilities:{envelope:'oneshot',pitchMode:'hz',targets:ALL_LANES,supportsHoldPattern:true,supportsPan:true},
  match:(id,item)=>item?.groupId==='samples'||(typeof id==='string'&&id.startsWith('sample:')),edit:openPanel
 });

 /* ---------- Desktop VST3 / LV2 / AU Live Instrument Provider (Polyphonic MPE) ----------
    Exposes loaded Native Rack instrument slots ("vst:slot:<uid>") and scanned instrument plug-ins
    ("vst:plugin:<pluginId>") directly inside Wave Starter, Keyboard, and Particle selectors.
    Uses polyphonic MPE microtonal pitch-bend so JI / EDO / Bohlen-Pierce intervals stay exact. */
 const __XenVstProvider=(()=>{
  const PREFIX='vst:',SLOT_PREFIX='vst:slot:',PLUGIN_PREFIX='vst:plugin:';
  const MAX_PARTICLE_VOICES=8,DEFAULT_GATE_MS=600,DEFAULT_PARTICLE_GATE_MS=220,DEFAULT_PREVIEW_GATE_MS=520,DEFAULT_BEND_RANGE=48;
  let /** @type {import('../ts/live/synthRegistry').RackSlot[]} */ rackSlots=[],/** @type {import('../ts/live/synthRegistry').KnownPlugin[]} */ knownInstruments=[],loaded=false,refreshing=false,/** @type {(() => void) | null} */ unsubRack=null;
  /** Plug-in id → uid of its slot. @type {Map<string, number>} */
  const pluginToSlot=new Map();
  /** Plug-in id → its slot, as soon as it is loaded. @type {Map<string, Promise<number>>} */
  const pendingLoad=new Map();
  /** @type {Map<string, import('../ts/live/synthRegistry').PendingPluginNote>} */
  const pendingTriggers=new Map(); // lane+':'+keyId -> { token, lane, pointer, startedAt, cleanup }
  /** @type {Map<string, import('../ts/live/synthRegistry').PluginVoice>} */
  const activeVoices=new Map(); // lane+':'+keyId -> { slotUid, voiceKey, timer, lane, startedAt }
  /** @type {Map<string, import('../ts/live/synthRegistry').PluginFollower>} */
  const followers=new Map();    // lane+':'+keyId -> { slotUid, voiceKey, lane, base, oct0, mode, last, pos, macro, pressure }
  /** @type {Map<string, () => void>} */
  const pointerCleanups=new Map(); // lane+':'+keyId -> detach fn
  /** Keys released while the sustain pedal is down. @type {Set<string>} */
  const deferredSustain=new Set();
  /** @type {Map<number, number>} */
  const lastSlotExpr=new Map(); // slotUid -> last sent CC11 expression
  let sustaining=false,/** @type {SynthCursor | null} */ cursor=null,raf=0,wheel=1,prevHz=0,arrowAt=-1e9,lastTick=0,octPos=0,seq=0,pendingSeq=0;

  const desktop=()=>typeof window!=='undefined'&&window.__XenDesktop&&window.__XenDesktop.isDesktop?window.__XenDesktop:null;
  /** @param {any} d @returns {d is { mpe: NonNullable<import('../ts/live/synthRegistry').DesktopInstruments['mpe']> }} */
  const hasMpe=d=>!!(d&&d.mpe&&typeof d.mpe.noteOn==='function');
  const getHoldFactor=()=>typeof __xenHoldF==='function'?__xenHoldF():2;
  const exprScale=()=>{const e=cursor?.expression?.();return Number.isFinite(e)?clamp(1+/** @type {number} */ (e)*1.4,0.2,1.6):1};
  /** @type {(key: string) => void} */
  const clearPointerCleanup=k=>{const fn=pointerCleanups.get(k);if(fn){pointerCleanups.delete(k);try{fn()}catch{}}};
  /** @type {(key: string) => void} */
  const cancelPendingTrigger=k=>{
   const pend=pendingTriggers.get(k);
   if(!pend)return;
   pendingTriggers.delete(k);
   if(pend.cleanup){try{pend.cleanup()}catch{}}
  };

  /** @param {any} id @returns {{ kind: 'slot', uid: number } | { kind: 'plugin', pluginId: string } | null} */
  function parseId(id){
   if(typeof id!=='string'||!id.startsWith(PREFIX))return null;
   if(id.startsWith(SLOT_PREFIX)){
    const uid=Number.parseInt(id.slice(SLOT_PREFIX.length),10);
    return Number.isFinite(uid)&&uid>0?{kind:'slot',uid}:null;
   }
   if(id.startsWith(PLUGIN_PREFIX)){
    const pluginId=id.slice(PLUGIN_PREFIX.length);
    return pluginId?{kind:'plugin',pluginId}:null;
   }
   return null;
  }

  /** Takes over what the desktop app reports; unchecked data, `null` = keep what is known.
   @param {any} state @param {any} plugins */
  function applyRackState(state,plugins){
   const nextSlots=Array.isArray(state?.rack)
    ?state.rack.filter(s=>s&&s.kind==='instrument'&&Number.isFinite(Number(s.uid))).map(s=>({
      uid:Number(s.uid),
      pluginId:typeof s.pluginId==='string'?s.pluginId:'',
      name:String(s.name||'VST Instrument'),
      format:String(s.format||'VST3'),
      bypassed:!!s.bypassed
     }))
    :rackSlots;
   const nextPlugins=Array.isArray(plugins)
    ?plugins.filter(p=>p&&p.instrument&&typeof p.id==='string'&&p.id).map(p=>({
      id:String(p.id),name:String(p.name||'Instrument'),vendor:String(p.vendor||''),format:String(p.format||'VST3')
     })).sort((a,b)=>a.name.localeCompare(b.name))
    :knownInstruments;
   const prevSig=JSON.stringify([rackSlots,knownInstruments]);
   rackSlots=nextSlots;
   knownInstruments=nextPlugins;
   // Deterministic pluginId -> uid mapping (exact pluginId from AudioEngine::describe first, name+format fallback for older shells)
   const liveUids=new Set(rackSlots.map(s=>s.uid));
   for(const [pid,uid] of [...pluginToSlot.entries()])if(!liveUids.has(uid))pluginToSlot.delete(pid);
   for(const slot of rackSlots){
    if(slot.pluginId&&!pluginToSlot.has(slot.pluginId))pluginToSlot.set(slot.pluginId,slot.uid);
   }
   for(const slot of rackSlots){
    if(slot.pluginId)continue;
    for(const p of knownInstruments){
     if(p.name===slot.name&&p.format===slot.format&&!pluginToSlot.has(p.id))pluginToSlot.set(p.id,slot.uid);
    }
   }
   loaded=true;
   if(JSON.stringify([rackSlots,knownInstruments])!==prevSig)notify();
  }

  async function refresh(){
   const d=desktop();
   if(!d||refreshing)return;
   refreshing=true;
   try{
    const [st,pl]=await Promise.all([
     d.rack?.state?.().catch(()=>null),
     d.rack?.plugins?.().catch(()=>null)
    ]);
    applyRackState(st,pl);
   }finally{refreshing=false}
  }

  function attachDesktopEvents(){
   const d=desktop();
   if(!d||unsubRack)return;
   if(typeof d.onRackChanged==='function'){
    try{
     unsubRack=d.onRackChanged(st=>{
      applyRackState(st,null);
      if(!knownInstruments.length)void refresh();
     });
    }catch{}
   }
   void refresh();
  }

  /** 0 = not loaded. @param {string} soundId */
  function resolveSlotUid(soundId){
   const parsed=parseId(soundId);
   if(!parsed)return 0;
   if(parsed.kind==='slot')return parsed.uid;
   return pluginToSlot.get(parsed.pluginId)||0;
  }

  /** @param {string} soundId */
  function canonicalId(soundId){
   const parsed=parseId(soundId);
   if(!parsed||parsed.kind!=='plugin')return soundId;
   const uid=pluginToSlot.get(parsed.pluginId);
   return uid?SLOT_PREFIX+uid:soundId;
  }

  /** Loads a plug-in unless it is there already. 0 = that failed.
   @param {string} pluginId @returns {Promise<number>} */
  async function ensurePluginSlot(pluginId){
   const existing=pluginToSlot.get(pluginId);
   if(existing&&rackSlots.some(s=>s.uid===existing))return existing;
   if(pendingLoad.has(pluginId))return /** @type {Promise<number>} */ (pendingLoad.get(pluginId));
   const d=desktop();
   if(!d?.rack?.add)return 0;
   const before=new Set(rackSlots.map(s=>s.uid));
   const job=(async()=>{
    try{
     const err=await d.rack.add('instrument',pluginId);
     if(typeof err==='string'&&err.length)return 0;
     const st=await d.rack.state?.();
     applyRackState(st,null);
     const byPluginId=rackSlots.find(s=>s.pluginId===pluginId);
     if(byPluginId){pluginToSlot.set(pluginId,byPluginId.uid);return byPluginId.uid}
     const added=rackSlots.find(s=>!before.has(s.uid));
     if(added){pluginToSlot.set(pluginId,added.uid);return added.uid}
     const byName=knownInstruments.find(p=>p.id===pluginId);
     const matched=byName?rackSlots.find(s=>s.name===byName.name&&s.format===byName.format):rackSlots[rackSlots.length-1];
     if(matched){pluginToSlot.set(pluginId,matched.uid);return matched.uid}
     return 0;
    }catch{return 0}
    finally{pendingLoad.delete(pluginId)}
   })();
   pendingLoad.set(pluginId,job);
   return job;
  }

  /** @param {string} soundId */
  async function openEditor(soundId){
   const d=desktop();
   if(!d?.rack?.editor)return false;
   const parsed=parseId(soundId);
   if(!parsed)return false;
   const uid=parsed.kind==='slot'?parsed.uid:await ensurePluginSlot(parsed.pluginId);
   if(!uid)return false;
   await d.rack.editor(uid);
   return true;
  }

  /** @param {number} slotUid @param {string} voiceKey @param {number} hz @param {number} velocity */
  function sendNoteOn(slotUid,voiceKey,hz,velocity){
   const d=desktop();
   if(!d||!slotUid)return false;
   const vel=clamp(velocity,0.03,1);
   if(hasMpe(d)){
    d.mpe.noteOn(slotUid,voiceKey,hz,vel,DEFAULT_BEND_RANGE);
    return true;
   }
   if(typeof d.midi==='function'){
    const m=hzToMpe(hz,2);
    d.midi('pitchBend',1,m.bendSigned,0);
    d.midi('noteOn',1,m.note,Math.max(1,Math.min(127,Math.round(vel*127))));
    return true;
   }
   return false;
  }

  /** @param {number} slotUid @param {string} voiceKey @param {number} hz */
  function sendBend(slotUid,voiceKey,hz){
   const d=desktop();
   if(!d||!slotUid)return;
   if(hasMpe(d))d.mpe.bend(slotUid,voiceKey,hz);
  }

  /** @param {number} slotUid @param {string} voiceKey @param {any} val01 */
  function sendTimbre(slotUid,voiceKey,val01){
   const d=desktop();
   if(!d||!slotUid||!Number.isFinite(val01))return;
   if(hasMpe(d)&&typeof d.mpe.timbre==='function')d.mpe.timbre(slotUid,voiceKey,clamp(val01,0,1));
  }

  /** @param {number} slotUid @param {string} voiceKey @param {number} val01 */
  function sendPressure(slotUid,voiceKey,val01){
   const d=desktop();
   if(!d||!slotUid||!Number.isFinite(val01))return;
   if(hasMpe(d)&&typeof d.mpe.pressure==='function')d.mpe.pressure(slotUid,voiceKey,clamp(val01,0,1));
  }

  /** @param {number} slotUid @param {number} val01 */
  function sendExpression(slotUid,val01){
   const d=desktop();
   if(!d||!slotUid||!Number.isFinite(val01))return;
   if(hasMpe(d)&&typeof d.mpe.expression==='function')d.mpe.expression(slotUid,clamp(val01,0,1));
  }

  /** @param {number} slotUid @param {string} voiceKey */
  function sendNoteOff(slotUid,voiceKey){
   const d=desktop();
   if(!d||!slotUid)return;
   if(hasMpe(d))d.mpe.noteOff(slotUid,voiceKey);
  }

  /** @param {string} k "lane:key" @param {boolean} [force] despite the sustain pedal */
  function stopVoiceKey(k,force=false){
   cancelPendingTrigger(k);
   clearPointerCleanup(k);
   followers.delete(k);
   if(!followers.size)wheel=1;
   const rec=activeVoices.get(k);
   if(!rec)return;
   if(sustaining&&!force&&rec.lane!=='particle'){
    deferredSustain.add(k);
    return;
   }
   deferredSustain.delete(k);
   if(rec.timer){clearTimeout(rec.timer);rec.timer=0}
   activeVoices.delete(k);
   sendNoteOff(rec.slotUid,rec.voiceKey);
  }

  function enforceParticleCap(){
   const /** @type {[string, import('../ts/live/synthRegistry').PluginVoice][]} */ pVoices=[];
   for(const [k,v] of activeVoices.entries())if(v.lane==='particle')pVoices.push([k,v]);
   if(pVoices.length<MAX_PARTICLE_VOICES)return;
   pVoices.sort((a,b)=>a[1].startedAt-b[1].startedAt);
   while(pVoices.length>=MAX_PARTICLE_VOICES){
    const oldest=pVoices.shift();
    if(oldest)stopVoiceKey(oldest[0],true);
   }
  }

  function tickGlide(){
   raf=0;
   if(!followers.size||!cursor){prevHz=0;return}
   const now=performance.now(),dt=Math.min(.1,Math.max(.001,(now-lastTick)/1000||.016));
   lastTick=now;
   const hz=cursor.hz?.()||0,arrows=cursor.arrows?.(),focus=cursor.focusHz?.()||0;
   if(hz>0&&prevHz>0&&((arrows&&(arrows.up||arrows.down))||now-arrowAt<900))wheel*=hz/prevHz;
   prevHz=hz>0?hz:prevHz;
   wheel=clamp(wheel,.25,4);
   const k=1-Math.pow(.65,dt*60);
   const oTarget=cursor.octave?.()===true?Math.log2(getHoldFactor()):0;
   octPos+=(oTarget-octPos)*(1-Math.exp(-dt/.04));
   if(Math.abs(oTarget-octPos)<.002)octPos=oTarget;
   const oct=Math.pow(2,octPos);
   const exprRaw=/** @type {number} */ (cursor.expression?.()); // `hasExpr` says whether it is one
   const hasExpr=Number.isFinite(exprRaw);
   const pressureTarget=hasExpr?clamp(0.5+exprRaw*0.5,0,1):null;
   const exprTarget=hasExpr?clamp(0.75+exprRaw*0.25,0.15,1):null;
   for(const f of followers.values()){
    let target=0;
    if(f.mode==='cursor'){
     if(!(focus>0))continue;
     if(cursor.snap?.()===true)f.pos=Math.log2(focus);
     else f.pos+=(Math.log2(focus)-f.pos)*k;
     target=Math.pow(2,f.pos);
    }else{
     const lo=cursor.laneOct?.(f.lane)??1;
     target=f.base*wheel*(lo/(f.oct0||1));
    }
    target*=oct;
    if(target>0&&Math.abs(1200*Math.log2(target/f.last))>.4){
     f.last=target;
     sendBend(f.slotUid,f.voiceKey,target);
    }
    if(cursor.grad&&typeof __XenPsyLab!=='undefined'){
     const g=cursor.grad(),m=__XenPsyLab.law(g.tOn,g.tMode,g.x/Math.max(1,g.width));
     if(Math.abs(m-(f.macro??-1))>.01){f.macro=m;sendTimbre(f.slotUid,f.voiceKey,m)}
    }
    if(pressureTarget!==null&&f.lane==='keyboard'){
     if(f.pressure<0&&Math.abs(exprRaw)>0.015){
      f.pressure=pressureTarget;
      sendPressure(f.slotUid,f.voiceKey,pressureTarget);
     }else if(f.pressure>=0&&Math.abs(pressureTarget-f.pressure)>0.015){
      f.pressure=pressureTarget;
      sendPressure(f.slotUid,f.voiceKey,pressureTarget);
     }
     const prevE=lastSlotExpr.get(f.slotUid);
     if(exprTarget!==null&&(prevE===undefined?Math.abs(exprRaw)>0.015:Math.abs(exprTarget-prevE)>0.015)){
      lastSlotExpr.set(f.slotUid,exprTarget);
      sendExpression(f.slotUid,exprTarget);
     }
    }
   }
   raf=requestAnimationFrame(tickGlide);
  }

  /** @param {string} k @param {number} slotUid @param {string} voiceKey @param {string} lane @param {number} baseHz @param {'cursor' | 'wheel'} mode */
  function startGlide(k,slotUid,voiceKey,lane,baseHz,mode){
   if(!followers.size){
    octPos=cursor?.octave?.()===true?Math.log2(getHoldFactor()):0;
    prevHz=cursor?.hz?.()||0;
    arrowAt=-1e9;
   }
   followers.set(k,{slotUid,voiceKey,lane,base:baseHz,oct0:cursor?.laneOct?.(lane)??1,mode,last:baseHz*Math.pow(2,octPos),pos:Math.log2(baseHz),macro:-1,pressure:-1});
   if(!raf&&typeof requestAnimationFrame==='function')raf=requestAnimationFrame(tickGlide);
  }

  function entries(){
   const d=desktop();
   if(!d)return [];
   attachDesktopEvents();
   const out=[];
   const loadedPluginIds=new Set();
   const loadedNames=new Set();
   for(const s of rackSlots){
    if(s.pluginId)loadedPluginIds.add(s.pluginId);
    loadedNames.add(s.format+'|'+s.name);
    out.push({
     value:SLOT_PREFIX+s.uid,
     label:`${s.name} [${s.format} #${s.uid}]${s.bypassed?' (bypassed)':''}`,
     hint:`Live Desktop ${s.format} instrument · Polyphonic Microtonal MPE · Wave / Keyboard / Particles / Hold`,
     originLabel:s.format
    });
   }
   for(const p of knownInstruments){
    if(loadedPluginIds.has(p.id)||(!loadedPluginIds.size&&loadedNames.has(p.format+'|'+p.name)))continue;
    out.push({
     value:PLUGIN_PREFIX+p.id,
     label:`+ ${p.name} [${p.format}]`,
     hint:`Load ${p.format} instrument into Native Rack · Polyphonic Microtonal MPE`,
     originLabel:p.format
    });
   }
   return out;
  }

  /** @param {string} lane @param {string} soundId */
  function warm(lane,soundId){
   attachDesktopEvents();
   const parsed=parseId(soundId);
   if(!parsed)return false;
   if(parsed.kind==='plugin')void ensurePluginSlot(parsed.pluginId);
   const uid=resolveSlotUid(soundId);
   const d=desktop();
   if(uid&&hasMpe(d)&&typeof d.mpe.setBendRange==='function')d.mpe.setBendRange(uid,DEFAULT_BEND_RANGE);
   return true;
  }

  /** @param {DirectTrigger} req @returns {boolean} */
  function trigger(req){
   const d=desktop();
   if(!d)return false;
   const lane=normalizeLane(req.lane||'wave');
   const parsed=parseId(req.id);
   if(!parsed)return false;
   const hz=Number(req.hz);
   if(!Number.isFinite(hz)||hz<=0)return false;
   const keyId=req.keyId||(lane==='particle'?'p'+(++seq):'v'+(++seq));
   const k=lane+':'+keyId;
   const slotUid=resolveSlotUid(req.id);
   if(!slotUid){
    if(parsed.kind==='plugin'){
     // Track pending async load so stop/allOff/drop/panic or pointer mouseup cancels before noteOn (prevents stuck notes!)
     cancelPendingTrigger(k);
     const token=++pendingSeq;
     const isGated=req.isPreview===true||req.isHoldPulse===true||lane==='particle'||(Number.isFinite(req.gateMs)&&/** @type {number} */ (req.gateMs)>0);
     let /** @type {(() => void) | null} */ cleanup=null;
     if(req.pointer&&typeof window!=='undefined'){
      const onEnd=()=>{cancelPendingTrigger(k)};
      cleanup=()=>{window.removeEventListener('mouseup',onEnd,true);window.removeEventListener('blur',onEnd)};
      window.addEventListener('mouseup',onEnd,true);
      window.addEventListener('blur',onEnd);
     }
     const startedAt=performance.now();
     pendingTriggers.set(k,{token,lane,pointer:!!req.pointer,startedAt,cleanup});
     void ensurePluginSlot(parsed.pluginId).then(uid=>{
      const cur=pendingTriggers.get(k);
      if(!cur||cur.token!==token)return;
      cancelPendingTrigger(k);
      if(!uid)return;
      // Avoid firing stale pulses if plugin load took too long
      if(isGated&&performance.now()-startedAt>1500)return;
      trigger({...req,lane,keyId,id:SLOT_PREFIX+uid});
     });
    }
    return true;
   }
   cancelPendingTrigger(k);
   if(lane==='particle')enforceParticleCap();
   // Retrigger cleanly if same key is already sounding
   if(activeVoices.has(k))stopVoiceKey(k,true);
   const voiceKey=k+':'+(++seq);
   const isPreview=req.isPreview===true;
   const playHz=(lane!=='particle'&&!isPreview&&cursor?.octave?.()===true)?hz*getHoldFactor():hz;
   const baseVel=req.velocity==null?0.8:req.velocity;
   if(baseVel<=0)return false;
   const vel=clamp(baseVel*(lane==='keyboard'&&!isPreview?exprScale():1),0.03,1);
   if(!sendNoteOn(slotUid,voiceKey,playHz,vel))return false;
   if(Number.isFinite(req.macro))sendTimbre(slotUid,voiceKey,req.macro);

   const /** @type {import('../ts/live/synthRegistry').PluginVoice} */ rec={slotUid,voiceKey,lane,timer:0,startedAt:performance.now()};
   activeVoices.set(k,rec);

   // Gate policy:
   // - Preview -> clean preview gate without hold-chop shortening or pointer drag
   // - Particle / Hold pulse / explicit gateMs -> auto noteOff after gateMs
   // - Wave pointer drag -> held until mouseup/blur with cursor MPE glissando
   // - Keyboard non-hold -> held until keyup with arrow-key MPE pitch-wheel
   // - Wave Enter non-hold -> default 600 ms gate
   const hasGate=Number.isFinite(req.gateMs)&&/** @type {number} */ (req.gateMs)>0;
   if(isPreview){
    const gMs=hasGate?clamp(/** @type {number} */ (req.gateMs),80,4000):DEFAULT_PREVIEW_GATE_MS;
    rec.timer=setTimeout(()=>stopVoiceKey(k,true),gMs);
    return true;
   }
   if(req.isHoldPulse||lane==='particle'||hasGate){
    const gMs=hasGate
     ?clamp(/** @type {number} */ (req.gateMs),30,4000)
     :lane==='particle'
      ?DEFAULT_PARTICLE_GATE_MS
      :clamp((req.holdIntervalMs||240)*0.72,40,420);
    rec.timer=setTimeout(()=>stopVoiceKey(k,true),gMs);
    return true;
   }
   if(lane==='keyboard'){
    startGlide(k,slotUid,voiceKey,'keyboard',hz,'wheel');
    return true;
   }
   if(req.pointer){
    startGlide(k,slotUid,voiceKey,'wave',hz,'cursor');
    if(typeof window!=='undefined'){
     clearPointerCleanup(k);
     const detach=()=>{window.removeEventListener('mouseup',end,true);window.removeEventListener('blur',end)};
     const end=()=>{pointerCleanups.delete(k);detach();stopVoiceKey(k,false)};
     pointerCleanups.set(k,detach);
     window.addEventListener('mouseup',end,true);
     window.addEventListener('blur',end);
    }
    return true;
   }
   rec.timer=setTimeout(()=>stopVoiceKey(k,false),DEFAULT_GATE_MS);
   return true;
  }

  /** @param {string} lane @param {string} keyId @param {number} hz */
  function bend(lane,keyId,hz){
   const rec=activeVoices.get(lane+':'+keyId);
   if(rec)sendBend(rec.slotUid,rec.voiceKey,hz);
  }

  /** @param {string} lane @param {number} val */
  function macro(lane,val){
   for(const rec of activeVoices.values())if(rec.lane===lane)sendTimbre(rec.slotUid,rec.voiceKey,val);
  }

  /** @param {boolean} on */
  function sustain(on){
   on=!!on;
   if(on===sustaining)return;
   sustaining=on;
   if(!on){
    for(const k of [...deferredSustain])stopVoiceKey(k,true);
    deferredSustain.clear();
   }
  }

  /** @param {string} lane @param {string} keyId @param {{ fast?: boolean }} [opts] */
  function stop(lane,keyId,opts){
   stopVoiceKey(lane+':'+keyId,opts?.fast===true);
  }

  /** @param {string} [lane] */
  function allOff(lane){
   for(const k of [...pendingTriggers.keys()]){
    if(!lane||k.startsWith(lane+':'))cancelPendingTrigger(k);
   }
   for(const k of [...activeVoices.keys()]){
    if(!lane||k.startsWith(lane+':'))stopVoiceKey(k,true);
   }
  }

  /** @param {string} lane */
  function drop(lane){allOff(lane)}

  function panic(){
   sustaining=false;
   for(const k of [...pendingTriggers.keys()])cancelPendingTrigger(k);
   for(const k of [...pointerCleanups.keys()])clearPointerCleanup(k);
   followers.clear();
   deferredSustain.clear();
   lastSlotExpr.clear();
   wheel=1;
   for(const k of [...activeVoices.keys()])stopVoiceKey(k,true);
   const d=desktop();
   if(hasMpe(d)&&typeof d.mpe.allNotesOff==='function')d.mpe.allNotesOff(0);
   else if(d&&typeof d.midi==='function')d.midi('allNotesOff',1,0,0);
  }

  if(typeof window!=='undefined'){
   window.addEventListener('blur',()=>sustain(false));
   if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)sustain(false)});
   if(desktop())attachDesktopEvents();
  }

  return Object.freeze({
   id:'vst',label:'VST3 / Plugins',order:60,prefix:PREFIX,builtin:true,directDispatch:true,
   capabilities:{envelope:/** @type {'gated'} */ ('gated'),pitchMode:/** @type {'mpe'} */ ('mpe'),targets:ALL_LANES,supportsHoldPattern:true,supportsGlide:true,supportsPan:false,maxParticleVoices:MAX_PARTICLE_VOICES},
   entries,warm,trigger,bend,macro,sustain,stop,allOff,drop,panic,canonicalId,openEditor,
   /** @param {SynthCursor | null} api */
   bindCursor(api){cursor=api||null},
   arrowKey(){arrowAt=performance.now()},
   refresh,
   /** @param {any} st @param {any} pl */
   _setSnapshotForTest(st,pl){applyRackState(st,pl)}
  });
 })();

 register(__XenVstProvider);

 return Object.freeze({
  ALL_LANES,
  hzToMpe,
  register,
  unregister,
  get:(/** @type {string} */ id)=>providers.get(id)||null,
  listProviders,
  resolve,
  familyOf,
  getCapabilities,captureSongSounds,
  canonicalId,
  supportsTarget,
  supportsHold,
  isDirectProvider,
  canPan,
  panHint,
  entriesFor,
  warm,
  dropExcept,
  trigger,
  bend,
  macro,
  sustain,
  stop,
  allOff,
  panic,
  bindCursor,
  arrowKey,
  syncVolumes,
  setClassicDirectPilot,
  getClassicDirectPilotStats,
  vst:__XenVstProvider,
  /* a provider's list of sounds changed */
  changed:notify,
  snapshot:()=>revision,
  subscribe:(/** @type {() => void} */ fn)=>(listeners.add(fn),()=>listeners.delete(fn))
 });
})();
