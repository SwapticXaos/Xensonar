// @ts-check
/* RFL-ML-DIRECT-01: Nodal notes of a Melodic Loop are SYNTHESIZED in the Root Follow Loop, never granulated.
   Before, a Melodic Loop with Nodal instruments was rendered to audio and that audio was followed by the granular engine
   ("no direct Nodal RFL synth yet"). Now the direct synth path (synthPattern, lSe -> cSe) hands every `nodal:` note to the same
   real-time Nodal player the Melodic Loop itself uses (__XenNodalLive), at the Root Follow target frequency of that note.
   Raw audio inside the loop (sample blocks, imported material) keeps its sample/granular path in cSe: the loop is then a hybrid.
   Zone: WARM (player/instrument preparation, once per loop session), HOT only through the Nodal worklet (unchanged).
   Owner of the instruments: the Root Follow entry (synthPattern.nodalInstruments, embedded at send time); the library is only a
   fallback for entries saved before. One player per RFL session and pan position; it is registered in refs.activeNodesRef, so the
   RFL stop/fade (__f49StopRFL) disposes it together with every other node of the session. */
const __xenRflNodalSessions=/** @type {WeakMap<any, import('../../ts/live/rootFollowLoop').NodalNoteSession>} */ (new WeakMap());   // refs -> {bus, ctx, players: Map(panKey -> {player|null, ready: Promise})}
const __xenRflNodalBanks=new WeakMap();      // nodalInstruments object (from the entry) -> Map(presetId -> normalized instrument)
const __xenRflNodalStats={notes:0,played:0,dropped:0,unprepared:0,missing:0,errors:0,retuned:0};
/** @type {any} */ let __xenRflNodalLastPlayer=null; // diagnostics only (stats().player)
const __xenRflNodalLibraryCache=new Map(); // presetId -> instrument, for entries saved before instruments were embedded
/** @param {string} presetId @param {any} bank */
function __xenRflNodalInstrument(presetId,bank){
 // The player keys its prepared state by the instrument OBJECT: one entry must always hand out the same object.
 const embedded=!!bank&&typeof bank==='object';
 let cache=embedded?__xenRflNodalBanks.get(bank):__xenRflNodalLibraryCache;
 if(!cache){cache=new Map();__xenRflNodalBanks.set(bank,cache)}
 if(cache.has(presetId))return cache.get(presetId);
 let /** @type {import('../../ts/nodal/instrument').NodalInstrument | null} */ instrument=null;
 try{instrument=embedded&&bank[presetId]?__XenNodalModel.normalize(bank[presetId]):(typeof nodalFindInstrument==='function'?nodalFindInstrument(presetId,null):null)}catch{instrument=null}
 if(instrument||embedded)cache.set(presetId,instrument);
 return instrument;
}
/** @param {BaseAudioContext} ctx @param {import('../../ts/live/rootFollowLoop').RootFollowRefs} refs @param {AudioNode} bus @returns {import('../../ts/live/rootFollowLoop').NodalNoteSession} */
function __xenRflNodalSession(ctx,refs,bus){
 let s=/** @type {import('../../ts/live/rootFollowLoop').NodalNoteSession | null | undefined} */ (__xenRflNodalSessions.get(refs));
 if(s&&(s.bus!==bus||s.ctx!==ctx||s.disposed)){__xenRflNodalSessions.delete(refs);s=null}
 if(!s){
  s={bus,ctx,players:new Map(),disposed:false};
  const handle={stop(){/** @type {import('../../ts/live/rootFollowLoop').NodalNoteSession} */ (s).disposed=true;for(const p of /** @type {import('../../ts/live/rootFollowLoop').NodalNoteSession} */ (s).players.values()){try{p.player?.dispose()}catch{}try{p.pan?.disconnect()}catch{}}/** @type {import('../../ts/live/rootFollowLoop').NodalNoteSession} */ (s).players.clear()},disconnect(){}};
  refs.activeNodesRef.current.add(handle);__xenRflNodalSessions.set(refs,s);
 }
 return s;
}
/** @param {BaseAudioContext} ctx @param {import('../../ts/live/rootFollowLoop').RootFollowRefs} refs @param {AudioNode} bus @param {number} pan @returns {import('../../ts/live/rootFollowLoop').NodalPanPlayer} */
function __xenRflNodalPlayer(ctx,refs,bus,pan){
 const s=__xenRflNodalSession(ctx,refs,bus),key=Math.round(pan*100);
 let p=s.players.get(key);if(p)return p;
 const panner=ctx.createStereoPanner();panner.channelCount=1;panner.channelCountMode='explicit';panner.pan.value=key/100;panner.connect(bus);
 p=/** @type {import('../../ts/live/rootFollowLoop').NodalPanPlayer} */ ({player:null,pan:panner,failed:false,ready:/** @type {any} */ (null)});s.players.set(key,p);
 // The voice budget is shared with the Melodic Loop, the Live Room and the Art Installation (one ledger per context).
 const bridge=typeof __XenNodalInstallation!=='undefined'?__XenNodalInstallation.current:null;
 // One physical voice, one global ticket (as in the Melodic Loop); the DSP cost is accounted by the shared capacity ledger below.
 const acquire=()=>bridge?.acquireVoice?bridge.acquireVoice(1):{release(){}};
 p.ready=__XenNodalLive.createPlayer(ctx,panner,{acquire,onError:()=>{__xenRflNodalStats.errors++}},{
  maxCost:16,maxVoices:32,sharedCapacity:true,priority:'secondary',preserveTails:true,prepareOnControl:true,
  costForPlan:/** @param {any} plan @param {number} rate */ (plan,rate)=>nodalLivePlanCosts(plan,rate).attack,tailCostForPlan:/** @param {any} plan @param {number} rate */ (plan,rate)=>nodalLivePlanCosts(plan,rate).tail
 }).then(player=>{if(s.disposed){player.dispose();return null}p.player=player;__xenRflNodalLastPlayer=player;return player},()=>{p.failed=true;__xenRflNodalStats.errors++;return null});
 return p;
}
/* Called once per scheduler tick from the direct synth path, before its notes are scheduled: prepares every Nodal instrument of the
   pattern on every pan position it is used with. Idempotent; the first tick of a loop may still find them unprepared (dropped, counted). */
/** @param {BaseAudioContext} ctx @param {import('../../ts/live/rootFollowLoop').RootFollowRefs} refs @param {any} pattern */
function __xenRflNodalPrepare(ctx,refs,pattern){
 const bus=refs?.gainRef?.current;if(!bus||!pattern?.tracks||!pattern?.notes)return false;
 const tracks=new Map(pattern.tracks.map(/** @param {any} t */ t=>[t.id,t]));let any=false;
 for(const note of pattern.notes){
  const track=tracks.get(note.trackId),presetId=note.instrumentPresetOverride??track?.instrumentPreset??null;
  if(typeof presetId!=='string'||!presetId.startsWith('nodal:')||track?.enabled===false)continue;any=true;
  const instrument=__xenRflNodalInstrument(presetId,pattern.nodalInstruments);if(!instrument)continue;
  const p=__xenRflNodalPlayer(ctx,refs,bus,Math.max(-1,Math.min(1,note.panOverride??track?.pan??0)));
  if(!p.preparing)p.preparing=new Set();
  if(!p.preparing.has(instrument)){p.preparing.add(instrument);p.ready.then(/** @param {any} player */ player=>player?.prepare(instrument)).catch(()=>{__xenRflNodalStats.errors++})}
 }
 return any;
}
/* scheduleDirectNote for a `nodal:` note. Returns true when the note belongs to Nodal (played or dropped), false otherwise. */
/** @param {any} e */
function __xenRflNodalNote(e){
 const presetId=e.presetId;if(typeof presetId!=='string'||!presetId.startsWith('nodal:'))return false;
 __xenRflNodalStats.notes++;
 const instrument=__xenRflNodalInstrument(presetId,e.nodalInstruments);
 if(!instrument){__xenRflNodalStats.missing++;return true}
 const ctx=e.ctx,p=__xenRflNodalPlayer(ctx,e.refs,e.destination,Math.max(-1,Math.min(1,e.trackPan??0)));
 const player=p.player;
 if(!player||!player.isPrepared(instrument)){__xenRflNodalStats.unprepared++;if(p.ready&&!p.preparing?.has(instrument)){(p.preparing||(p.preparing=new Set())).add(instrument);p.ready.then(/** @param {any} x */ x=>x?.prepare(instrument)).catch(()=>{})}return true}
 const velocity=Math.max(0,Math.min(1,e.velocity??.8)),trackVolume=Math.max(0,Math.min(1,e.trackVolume??.8));
 // Same level contract as the Melodic Loop's own Nodal playback (nodalMelodicNoteOptions): gain = track volume * .7.
 /** @type {any} */ const __contracts=typeof globalThis!=='undefined'?globalThis.__XenContracts:null;
 const __rawHz=__contracts&&typeof __contracts.pitchToHz==='function'&&(e.pitchSpec||typeof e.targetFrequency==='object')
  ?__contracts.pitchToHz(e.pitchSpec||e.targetFrequency)
  :e.targetFrequency;
 /** @type {Record<string,any>} */
 const options={frequency:Math.max(5,Math.min(12000,__rawHz)),velocity,gain:trackVolume*.7,
  durationSec:Math.max(.02,Math.min(30,e.noteDuration)),confirmStart:true};
 if(e.fadeInSec>0)options.attackSec=Math.max(.003,Math.min(2,e.fadeInSec));
 if(e.fadeOutSec>0)options.releaseSec=Math.max(.006,Math.min(3,e.fadeOutSec));
 if(e.localField&&typeof resolveNodalArticulationFields==='function'){try{Object.assign(options,resolveNodalArticulationFields(instrument.articulation,e.localField,true,[]))}catch{}}
 const at=Math.max(e.noteStart,ctx.currentTime+.002);
 let /** @type {import('../../ts/nodal/player').NoteHandle | null} */ voice=null;try{voice=player.noteOn(instrument,options,at)}catch{voice=null}
 if(voice){__xenRflNodalStats.played++;voice.started?.catch?.(()=>{});
  // remembered for the root following of sounding notes (__xenRflNodalRetune), like the synth voices' frequencyTargets
  const sess=__xenRflNodalSessions.get(e.refs),base=Number(e.baseFrequency);
  if(sess&&Number.isFinite(base)&&base>0&&typeof voice.setFrequency==='function'){if(!sess.voices)sess.voices=[];sess.voices.push({voice,base,ratio:options.frequency/base,end:at+options.durationSec+.05});if(sess.voices.length>96)sess.voices.splice(0,sess.voices.length-96)}
 }else __xenRflNodalStats.dropped++;
 return true;
}
/* The root moves while a Nodal note sounds: retune it like the synth voices (Dye), at most once per scheduler tick, from 1 cent on.
   PCM-cached voices refuse (setFrequency -> false) and keep their pitch; they are short attack templates. */
/** @param {import('../../ts/live/rootFollowLoop').RootFollowRefs} refs @param {number} now @param {number} ratio */
function __xenRflNodalRetune(refs,now,ratio){
 const sess=__xenRflNodalSessions.get(refs);if(!sess?.voices?.length||!Number.isFinite(ratio)||ratio<=0)return 0;
 let n=0;sess.voices=sess.voices.filter(v=>v.end>now);
 for(const v of sess.voices){if(Math.abs(1200*Math.log2(ratio/v.ratio))<1)continue;
  const hz=Math.max(5,Math.min(12000,v.base*ratio));let ok=false;try{ok=v.voice.setFrequency(hz)}catch{}
  if(ok){v.ratio=ratio;n++;__xenRflNodalStats.retuned++}}
 return n;
}
/* Which instruments the direct path synthesizes: built-in synth presets, Nodal, Entrophon (RFL-ML-DIRECT-02,
   src/audio/rfl/04_entrophon_direct.js) and raw audio (sample/material notes, granular or elastic, i.e. the hybrid). Custom
   instruments are not synthesized here yet: such a loop is still rendered to audio before it reaches the Root Follow Loop. */
/** @param {any} presetId */
function __xenRflDirectSupportsPreset(presetId){
 if(typeof presetId!=='string'||!presetId)return true;
 if(presetId.startsWith('nodal:')||presetId.startsWith('sample:'))return true;
 try{if(typeof __mlCustomId==='function'&&__mlCustomId(presetId))return false}catch{}
 return true;
}
globalThis.__XenRflNodalDirect=Object.freeze({stats:()=>{let player=null;try{const x=__xenRflNodalLastPlayer?.snapshot();player=x?{rejectReasons:x.rejectReasons,activeVoices:x.activeVoices,readyPlans:x.readyPlans}:null}catch{}return {...__xenRflNodalStats,player}},supportsPreset:__xenRflDirectSupportsPreset});
