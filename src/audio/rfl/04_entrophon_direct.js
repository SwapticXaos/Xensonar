// @ts-check
/* RFL-ML-DIRECT-02: Entrophon notes of a Melodic Loop are SYNTHESIZED in the Root Follow Loop, never granulated.
   The Melodic Loop renders each Entrophon note with the production C11 kernel in a worker (renderEntrophonSound /
   prepareEntrophonMelodicSources). The Root Follow Loop does the same, at the followed root: every note is rendered at its target
   frequency and cached; the followed root is quantized to the grid, so after one cycle every note is a cache hit.
   - exact:      a note rendered at exactly this frequency plays as it is,
   - varispeed:  until that render is ready, the nearest rendered frequency of the SAME note plays at the matching rate (one synthetic
                 note, resampled; no grains), and the exact render is queued,
   - prewarm:    every scheduler tick queues the whole pattern for the present root (bounded),
   - root moves: sounding notes follow through their playbackRate (like the synth voices).
   Zone: WARM (one worker per Root Follow session, sequential jobs, bounded cache), the audio path is one buffer source per note,
   exactly like the Melodic Loop's own Entrophon playback. Owner of the instruments: the Root Follow entry
   (synthPattern.entrophonInstruments, embedded at send time); factory/library as fallback. Disposed by the RFL stop (activeNodesRef). */
const __xenRflEntSessions=/** @type {WeakMap<any, import('../../ts/live/rootFollowVoices').NoteRenderSession>} */ (new WeakMap());
const __xenRflEntBanks=new WeakMap(),__xenRflEntLibraryCache=new Map();
const __xenRflEntStats={notes:0,exact:0,varispeed:0,dropped:0,renders:0,renderErrors:0,missing:0,retuned:0,cacheBytes:0};
const __XEN_RFL_ENT_CACHE_BYTES=64*1024*1024,__XEN_RFL_ENT_QUEUE=96;
let __xenRflEntLastSession=/** @type {import('../../ts/live/rootFollowVoices').NoteRenderSession | null} */ (null); // diagnostics only
/** @param {string} presetId @param {any} bank */
function __xenRflEntInstrument(presetId,bank){
 const embedded=!!bank&&typeof bank==='object';
 let cache=embedded?__xenRflEntBanks.get(bank):__xenRflEntLibraryCache;
 if(!cache){cache=new Map();__xenRflEntBanks.set(bank,cache)}
 if(cache.has(presetId))return cache.get(presetId);
 let instrument=null;
 try{instrument=embedded&&bank[presetId]?normalizeEntrophonInstrument(bank[presetId]):entrophonFindInstrument(presetId,null)}catch{instrument=null}
 if(instrument||embedded)cache.set(presetId,instrument);
 return instrument;
}
/* Everything that changes the rendered PCM, except the frequency (cache key = shape + frequency). */
/** @param {string} presetId @param {any} instrument @param {any} e @returns {import('../../ts/live/rootFollowVoices').NoteShape} */
function __xenRflEntShape(presetId,instrument,e){
 const durationSec=Math.max(.04,Math.min(30,e.noteDuration)),velocity=Math.max(0,Math.min(1,e.velocity??.8));
 const attackSec=Math.max(instrument.config.attack,e.fadeInSec>0?e.fadeInSec:0),releaseSec=Math.max(instrument.config.release,e.fadeOutSec>0?e.fadeOutSec:0);
 /** @type {Record<string,any>} */ let curves={};
 if(e.localField&&typeof resolveNodalArticulationFields==='function'){try{curves=resolveNodalArticulationFields({},e.localField,false,[])}catch{curves={}}}
 const options={velocity,durationSec,attackSec,releaseSec,volumeCurve:curves.volumeCurve??null,pitchCurve:curves.pitchCurve??null};
 const key=JSON.stringify([presetId,Math.round(velocity*1000),Math.round(durationSec*1000),Math.round(attackSec*1e4),Math.round(releaseSec*1e4),options.volumeCurve,options.pitchCurve]);
 return {key,options};
}
/** @param {number} hz */
const __xenRflEntHz=hz=>Math.round(hz*100)/100;
/** @param {BaseAudioContext} ctx @param {any} refs @param {AudioNode} bus @returns {import('../../ts/live/rootFollowVoices').NoteRenderSession} */
function __xenRflEntSession(ctx,refs,bus){
 let s=/** @type {import('../../ts/live/rootFollowVoices').NoteRenderSession | null | undefined} */ (__xenRflEntSessions.get(refs));
 if(s&&(s.bus!==bus||s.ctx!==ctx||s.disposed)){__xenRflEntSessions.delete(refs);s=null}
 if(s)return s;
 s={ctx,bus,cache:new Map(),queue:[],queued:new Set(),busy:false,worker:null,init:null,disposed:false,bytes:0,voices:[]};
 const handle={stop(){s.disposed=true;s.queue.length=0;s.queued.clear();try{s.worker?.dispose()}catch{}
   __xenRflEntStats.cacheBytes=Math.max(0,__xenRflEntStats.cacheBytes-s.bytes);s.cache.clear();s.bytes=0;s.voices.length=0},disconnect(){}};
 refs.activeNodesRef.current.add(handle);__xenRflEntSessions.set(refs,s);__xenRflEntLastSession=s;
 return s;
}
/** @param {import('../../ts/live/rootFollowVoices').NoteRenderSession} s @param {string} presetId @param {any} instrument @param {import('../../ts/live/rootFollowVoices').NoteShape} shape @param {number} hz */
function __xenRflEntRequest(s,presetId,instrument,shape,hz){
 const key=shape.key+'@'+__xenRflEntHz(hz);
 if(s.disposed||s.queued.has(key)||s.cache.get(shape.key)?.has(__xenRflEntHz(hz)))return;
 if(s.queue.length>=__XEN_RFL_ENT_QUEUE)return;
 s.queued.add(key);s.queue.push({key,presetId,instrument,shape,hz:__xenRflEntHz(hz)});
 __xenRflEntPump(s);
}
/** @param {import('../../ts/live/rootFollowVoices').NoteRenderSession} s */
async function __xenRflEntPump(s){
 if(s.busy||s.disposed)return;s.busy=true;
 try{
  if(!s.worker){s.worker=__entrophonCreateRenderWorker(null);s.init=s.worker.send({type:'init',wasm:GMe()})}
  await s.init;
  while(s.queue.length&&!s.disposed){
   const job=/** @type {import('../../ts/live/rootFollowVoices').RenderJob} */ (s.queue.shift());
   try{
    const plan=__entrophonMelodicRecord(job.instrument,{...job.shape.options,frequency:job.hz},s.ctx.sampleRate);
    const pcm=await s.worker.send({...plan,sampleRate:s.ctx.sampleRate,volumeCurve:job.shape.options.volumeCurve??undefined,pitchCurve:job.shape.options.pitchCurve??undefined});
    if(s.disposed)break;
    if(pcm.left?.length!==plan.frameCount||pcm.right?.length!==plan.frameCount)throw Error('Invalid Entrophon material');
    const buffer=s.ctx.createBuffer(2,plan.frameCount,s.ctx.sampleRate);buffer.copyToChannel(pcm.left,0);buffer.copyToChannel(pcm.right,1);
    let byFreq=s.cache.get(job.shape.key);if(!byFreq){byFreq=new Map();s.cache.set(job.shape.key,byFreq)}
    const bytes=plan.frameCount*8;byFreq.set(job.hz,{buffer,bytes,used:performance.now()});s.bytes+=bytes;__xenRflEntStats.cacheBytes+=bytes;__xenRflEntStats.renders++;
    __xenRflEntEvict(s);
   }catch(error){if(s.disposed)break;__xenRflEntStats.renderErrors++}
   finally{s.queued.delete(job.key)}
  }
 }catch{__xenRflEntStats.renderErrors++}
 finally{s.busy=false}
}
/** @param {import('../../ts/live/rootFollowVoices').NoteRenderSession} s */
function __xenRflEntEvict(s){
 if(s.bytes<=__XEN_RFL_ENT_CACHE_BYTES)return;
 /** @type {Array<[string,number,import('../../ts/live/rootFollowVoices').RenderedNote]>} */ const all=[];
 for(const [shape,m] of s.cache)for(const [hz,v] of m)all.push([shape,hz,v]);
 all.sort((a,b)=>a[2].used-b[2].used);
 for(const [shape,hz,v] of all){if(s.bytes<=__XEN_RFL_ENT_CACHE_BYTES*.75)break;/** @type {Map<number, import('../../ts/live/rootFollowVoices').RenderedNote>} */ (s.cache.get(shape)).delete(hz);s.bytes-=v.bytes;__xenRflEntStats.cacheBytes-=v.bytes}
}
/* Prewarm from the scheduler tick: every Entrophon note of the pattern at the present root ratio. Same note geometry as Jye. */
/** @param {any} ctx @param {any} refs @param {any} pattern @param {number} ratio @param {number} beatSec */
function __xenRflEntPrepare(ctx,refs,pattern,ratio,beatSec){
 const bus=refs?.gainRef?.current;if(!bus||!pattern?.notes||!Number.isFinite(ratio)||!(beatSec>0))return false;
 const tracks=new Map(pattern.tracks.map(/** @param {any} t */ t=>[t.id,t])),active=new Set(pattern.activeTrackIds),rep=typeof Xye==='function'?Xye(pattern.repetitionModel):2;let any=false,/** @type {import('../../ts/live/rootFollowVoices').NoteRenderSession | null} */ s=null;
 for(const note of pattern.notes){
  const track=tracks.get(note.trackId),presetId=note.instrumentPresetOverride??track?.instrumentPreset??null;
  if(typeof presetId!=='string'||!presetId.startsWith('entrophon:')||!track||track.enabled===false||!active.has(track.id)||note.velocity<=0||note.gate<=0)continue;
  const instrument=__xenRflEntInstrument(presetId,pattern.entrophonInstruments);if(!instrument)continue;any=true;
  s=s??__xenRflEntSession(ctx,refs,bus);
  const base=Math.max(20,Math.min(12e3,(note.lineHz??pattern.baseHz)*Math.pow(rep,Number.isFinite(note.octaveOffset)?note.octaveOffset:0)));
  const noteDuration=Math.max(.04,Math.max(.0625,note.durationBeats)*beatSec*Math.max(.05,Math.min(2,note.gate??1)));
  const shape=__xenRflEntShape(presetId,instrument,{noteDuration,velocity:note.velocity,fadeInSec:(note.fadeInBeats??0)*beatSec,fadeOutSec:(note.fadeOutBeats??0)*beatSec,localField:note.localField});
  __xenRflEntRequest(s,presetId,instrument,shape,Math.max(20,Math.min(12e3,base*ratio)));
 }
 return any;
}
/* scheduleDirectNote for an `entrophon:` note. Returns true when the note belongs to Entrophon (played or dropped). */
/** @param {any} e */
function __xenRflEntNote(e){
 const presetId=e.presetId;if(typeof presetId!=='string'||!presetId.startsWith('entrophon:'))return false;
 __xenRflEntStats.notes++;
 const instrument=__xenRflEntInstrument(presetId,e.entrophonInstruments);
 if(!instrument){__xenRflEntStats.missing++;return true}
 const ctx=e.ctx,s=__xenRflEntSession(ctx,e.refs,e.destination),shape=__xenRflEntShape(presetId,instrument,e);
 const target=Math.max(20,Math.min(12e3,e.targetFrequency)),hz=__xenRflEntHz(target),byFreq=s.cache.get(shape.key);
 let hit=byFreq?.get(hz)??null,renderedHz=hz;
 if(!hit){
  __xenRflEntRequest(s,presetId,instrument,shape,target);
  if(byFreq?.size){let best=null;for(const [f,v] of byFreq){const d=Math.abs(Math.log2(f/target));if(!best||d<best.d)best={d,f,v}}
   if(best&&best.d<=1){hit=best.v;renderedHz=best.f}}
  if(!hit){__xenRflEntStats.dropped++;return true}
  __xenRflEntStats.varispeed++;
 }else __xenRflEntStats.exact++;
 hit.used=performance.now();
 const at=Math.max(e.noteStart,ctx.currentTime+.002),rate=target/renderedHz;
 const src=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
 src.buffer=hit.buffer;src.playbackRate.value=rate;
 // Same level contract as the Melodic Loop's Entrophon playback (entrophonScheduleMelodic): gain = track volume.
 gain.gain.value=Math.max(0,Math.min(1,e.trackVolume??.8));pan.pan.value=Math.max(-1,Math.min(1,e.trackPan??0));
 src.connect(pan);pan.connect(gain);gain.connect(e.destination);
 src.start(at);
 const end=at+hit.buffer.duration/rate;
 const register=E3(e.refs);register({node:src});register({node:pan,cleanupDelayMs:Math.ceil((end-ctx.currentTime)*1000)+300});register({node:gain,cleanupDelayMs:Math.ceil((end-ctx.currentTime)*1000)+300});
 if(Number(e.baseFrequency)>0){s.voices.push({src,base:Number(e.baseFrequency),renderedHz,ratio:target/Number(e.baseFrequency),end});if(s.voices.length>96)s.voices.splice(0,s.voices.length-96)}
 return true;
}
/* The root moves while an Entrophon note sounds: follow through the playback rate (from 1 cent on). */
/** @param {any} refs @param {number} now @param {number} ratio */
function __xenRflEntRetune(refs,now,ratio){
 const s=__xenRflEntSessions.get(refs);if(!s?.voices?.length||!Number.isFinite(ratio)||ratio<=0)return 0;
 let n=0;s.voices=s.voices.filter(v=>v.end>now);
 for(const v of s.voices){if(Math.abs(1200*Math.log2(ratio/v.ratio))<1)continue;
  try{const p=v.src.playbackRate;p.cancelScheduledValues(now);p.setTargetAtTime(Math.max(.0625,Math.min(16,v.base*ratio/v.renderedHz)),now,.026);v.ratio=ratio;n++;__xenRflEntStats.retuned++}catch{}}
 return n;
}
globalThis.__XenRflEntrophonDirect=Object.freeze({stats:()=>({...__xenRflEntStats}),
 renderedFrequencies:()=>{const /** @type {number[]} */ out=[];for(const m of __xenRflEntLastSession?.cache.values()??[])for(const hz of m.keys())out.push(hz);return out.sort((a,b)=>a-b)}});
