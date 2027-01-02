/* Schwebwerk in the Live Room: a synth whose voices listen to each other and move until they beat as slowly or as fast as asked.
   This eager part only lists the sounds and registers the synth for Wave Starter, Keyboard and Particles. Engine, sound storage and editor
   (src/ts/schwebwerk) live in the chunk "schwebwerk", which is loaded when one of the sounds is chosen or restored, never when a menu is built.
   FACTORY_NAMES must equal the chunk's factory sounds; tests/schwebwerk_live.test.cjs checks that. */
const __XenSchwebwerk=(()=>{
 const PREFIX='schwebwerk:',KEY='xensonar.schwebwerk.sounds.v1';
 const FACTORY_NAMES=['Stretched World','Gahjer World','Gahjer Canyon','Gahjer Needle','Gahjer Fold','Stretched Grid','Stretched Tide','Narrow World','Breathing Bars','Hollow Drift','Still Water','Chromaflux','Resonant Bloom','Afterimage','Overtone Ripple','Gahjer Memory','Silent Bow','Harmonic Bow'];
 let chunk=null,bound=null,/** @type {string | null} */ raw=null,cache=[],readAt=0;
 function load(){if(chunk)return chunk;chunk=__xenLoadChunk('schwebwerk');chunk.host.bindCursor(bound);chunk.editor.connect({listChanged(){cache=[];__XenSynthRegistry.changed()}});return chunk}
 const entry=(/** @type {string} */ id,/** @type {string} */ name,/** @type {string} */ kind)=>({value:PREFIX+id,label:name,hint:'Aetherloom · '+kind+' · the voices tune by listening',originLabel:'Aetherloom'});
 /* menus are rebuilt on many renders: storage is read at most once per second */
 function entries(){const now=Date.now();if(cache.length&&now-readAt<1000)return cache;readAt=now;
  let /** @type {string | null} */ text=null;try{text=localStorage.getItem(KEY)}catch{}
  if(text===raw&&cache.length)return cache;raw=text;
  const list=FACTORY_NAMES.map(name=>entry('factory:'+name,name,'factory'));
  try{const data=text?JSON.parse(text):null;
   if(data?.format==='xensonar.schwebwerk'&&Array.isArray(data.user))for(const s of data.user.slice(0,500))if(s&&typeof s.id==='string'&&s.id&&typeof s.name==='string')list.push(entry(s.id,s.name.slice(0,60),'own sound'));
  }catch{}
  return cache=list}
 window.addEventListener('storage',event=>{if(event.key!==KEY&&event.key!==null)return;cache=[];chunk?.sounds.forget();chunk?.host.refresh();__XenSynthRegistry.changed()});
 __XenTs_songSounds.songSounds.subscribe(replaced=>{if(replaced)chunk?.host.refresh()});
 const call=(/** @type {string} */ name)=>(...args)=>chunk?.host[name](...args);
 __XenSynthRegistry.register({
  id:'schwebwerk',label:'Aetherloom',order:45,prefix:PREFIX,builtin:true,directDispatch:true,
  capabilities:{envelope:'sustained',pitchMode:'hz',gainMode:'lane-gain',targets:['wave','keyboard','particle'],supportsHoldPattern:true,supportsGlide:true,supportsPan:false,maxParticleVoices:6},
  entries,
  canonicalId:id=>id===PREFIX+'factory:Wechsellicht'?PREFIX+'factory:Chromaflux':id,
  warm(lane,id){const ok=load().host.prepare(lane,id);chunk.editor.laneChanged(lane,id);return ok},
  trigger:request=>load().host.trigger(request),
  edit:(lane,id,choose)=>{__XenSoundPanel.close();load().host.prepare(lane,id);chunk.editor.toggle(lane,id,choose)},
  bend:call('bend'),macro:call('macro'),sustain:call('sustain'),
  stop:(lane,keyId,opts)=>chunk?.host.stop(lane,keyId,opts?.fast===true),
  allOff:call('allOff'),
  drop:lane=>{chunk?.host.drop(lane);chunk?.editor.laneChanged(lane,null)},
  panic:call('panic'),
  bindCursor(cursor){bound=cursor;chunk?.host.bindCursor(cursor)},
  arrowKey:call('arrowKey'),
  syncVolumes:call('syncVolumes'),
  songSound(_,id){const {sounds}=load(),sound=sounds.current(id);return sound&&{id:sounds.canonicalId(id),name:sound.name,params:sound.params}}
 });
 return Object.freeze({PREFIX,FACTORY_NAMES,entries,load,loaded:()=>chunk});
})();
