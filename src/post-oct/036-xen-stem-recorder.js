/* STEMS-01 · record the Live Room as STEMS (not as one mixed take) and hand them to the Multitrack.
 *
 * What is captured: the four role buses of the Live Room mixer (Instruments = "main", Drone, Rhythm = drums / loops / root-follow impulses, Space = echo returns),
 * taken AFTER each role's own EQ / level and BEFORE the master chain (premaster, glue, clipper, limiter, trim). The sum of the four stems is exactly what enters the master chain.
 * The taps are extra connections out of the existing role gains (fan-out); no existing connection is changed, no node is inserted into the live path.
 *
 * Architecture (HOT / WARM / COLD):
 *  - HOT   one AudioWorklet with N stereo inputs, sample-aligned, typed arrays and a buffer pool (no allocation per block); exists only while recording.
 *  - WARM  the main thread only moves 8192-frame blocks (4 stems ≈ 1.4 MB/s) into the existing disk-backed PCM sink (IndexedDB, 4 MiB batches). No React state per block.
 *  - COLD  everything else (UI, finishing, sending to the Multitrack) runs on press / stop. Nothing is loaded or running when not recording.
 * Limit: 5 minutes per stem recording (the worklet stops by itself). Silent stems are not sent. Stem archives are deleted once the Multitrack has them.
 */
function __xenStemsWorkletModule(){
  class XenStemsCapture extends AudioWorkletProcessor{
    constructor(options){
      super();
      const op=options.processorOptions||{};
      this.n=Math.max(1,op.stems|0);this.fpc=8192;this.max=op.maxFrames>0?op.maxFrames:Infinity;
      this.pools=[];
      /** One open block per stem; null until a buffer comes back. @type {(Float32Array | null | undefined)[]} */
      this.blocks=[];
      for(let s=0;s<this.n;s++){const a=[];for(let k=0;k<8;k++)a.push(new Float32Array(this.fpc*2));this.blocks.push(a.pop());this.pools.push(a)}
      this.peaks=new Float32Array(this.n);
      this.pos=0;this.running=false;this.start=0;this.end=Infinity;this.captured=0;this.first=-1;this.expected=-1;this.gaps=0;this.missing=0;this.dead=false;
      this.port.onmessage=e=>{
        const m=e.data;if(!m)return;
        if(m.kind==='recycle'){const p=this.pools[m.stem|0];if(p&&m.data instanceof ArrayBuffer&&m.data.byteLength===this.fpc*8)p.push(new Float32Array(m.data));return}
        if(m.kind==='start'){if(this.first<0&&!this.running){this.start=Number.isFinite(m.startFrame)?Math.max(0,Math.floor(m.startFrame)):0;/* AUDIT-1117: no 32-bit cut (|0 wrapped after ~12.4 h of AudioContext time at 48 kHz) */this.running=true}return}
        if(m.kind==='stopAt'){if(this.running)this.end=m.frame;return}
        if(m.kind==='stop'){if(this.running)this.finish('stop');return}
        if(m.kind==='dispose'){this.running=false;this.dead=true}
      };
    }
    refill(){
      for(let s=0;s<this.n;s++)if(!this.blocks[s]){this.blocks[s]=this.pools[s].pop()||null;if(!this.blocks[s])return false}
      return true;
    }
    emit(){
      if(!this.pos)return true;
      for(let s=0;s<this.n;s++){const d=/** @type {Float32Array} */ (this.blocks[s]).buffer;this.port.postMessage({kind:'chunk',stem:s,frames:this.pos,data:d},[d]);this.blocks[s]=null}
      this.pos=0;
      return this.refill();
    }
    finish(/** @type {string} */ reason){
      this.running=false;this.emit();
      this.port.postMessage({kind:'done',reason,first:this.first,frames:this.captured,gaps:this.gaps,missing:this.missing,peaks:Array.from(this.peaks)});
    }
    process(inputs){
      if(this.dead)return false;
      if(!this.running)return true;
      const cf=currentFrame,frames=(inputs[0]&&inputs[0][0]&&inputs[0][0].length)||128;
      if(cf+frames<=this.start)return true;
      const begin=cf>this.start?cf:this.start,i0=begin-cf;
      if(this.first<0)this.first=begin;
      if(this.expected>=0&&this.expected!==begin){this.gaps++;if(begin>this.expected)this.missing+=begin-this.expected}
      if(!this.refill()){this.running=false;this.port.postMessage({kind:'error',message:'Stem transfer pool exhausted; recording stopped without concealing missing frames.'});return true}
      for(let i=i0;i<frames;i++){
        if(cf+i>=this.end||this.captured>=this.max){this.finish(this.captured>=this.max?'limit':'stopAt');return true}
        const at=this.pos*2;
        for(let s=0;s<this.n;s++){
          const inp=inputs[s],L=inp&&inp[0],R=inp&&(inp[1]||inp[0]);
          let l=L?L[i]:0,r=R?R[i]:0;
          if(l!==l)l=0;if(r!==r)r=0;
          const blk=/** @type {Float32Array} */ (this.blocks[s]);blk[at]=l;blk[at+1]=r;
          const al=l<0?-l:l,ar=r<0?-r:r,pk=al>ar?al:ar;if(pk>this.peaks[s])this.peaks[s]=pk;
        }
        this.pos++;this.captured++;
        if(this.pos===this.fpc&&!this.emit()){this.running=false;this.port.postMessage({kind:'error',message:'Stem transfer pool exhausted; recording stopped without concealing missing frames.'});return true}
      }
      this.expected=cf+frames;
      return true;
    }
  }
  registerProcessor('xensonar-stems-pcm-v1',XenStemsCapture);
}

const __XenStemRecorder=(()=>{
  const ROLES=Object.freeze([
    {id:'main',name:'Instruments',hint:'Particles, waves, keyboard, Entrophon and the other instrument voices'},
    {id:'drone',name:'Drone',hint:'The drone layer'},
    {id:'rhythm',name:'Rhythm',hint:'Drums, loops and root-follow impulses'},
    {id:'space',name:'Space',hint:'Echo and space returns'}]);
  const BROWSER_MAX_SECONDS=300,DESKTOP_MAX_SECONDS=1800;
  const maxSecondsNow=()=>globalThis.__XenDesktop?.isDesktop?DESKTOP_MAX_SECONDS:BROWSER_MAX_SECONDS;
  const listeners=new Set(),moduleByContext=new WeakMap();
  /* STEMS-02: which stems are recorded and where they are tapped (kept for the session; not saved with songs) */
  /* STEMS-03: 'instruments' mode splits the Instruments / Space buses into Particles / Waves / Keyboard (the per-kind Loop-Rec gain nodes that already exist in the live path) and the remainder */
  const PARTS=Object.freeze([
    {id:'particle',name:'Particle sounds',kind:'particle',hint:'Everything played by the particle sound engine (in the default setup Enter and the particles)'},
    {id:'wave',name:'Wave Starter',kind:'wave',hint:'Wave Starter, including Keyboard when both play the same synth and both tracks are enabled'},
    {id:'keyboard',name:'Keyboard',kind:'keyboard',hint:'Keyboard, unless it shares the Wave Starter track or uses the Psy Lab track'},
    {id:'psylab',name:'Psy Lab',psy:true,hint:'Psy Lab, whether played by the Wave Starter or the Keyboard'},
    {id:'drone',name:'Drone',role:'drone',hint:'The drone layer'},
    {id:'rhythm',name:'Rhythm',role:'rhythm',hint:'Drums, loops and root-follow impulses'},
    {id:'rest',name:'Other',rest:true,hint:'Everything else on the Instruments and Space buses (e.g. Nodal, echo returns) plus every instrument stem that is switched off'}]);
  /* STEMS-04: the synth family of a sound id. Wave Starter and Keyboard on the same synth share one track; different synths get their own tracks wherever the signal path keeps them apart. */
  const family=id=>typeof id!=='string'||!id?'Classic':id==='entrophon'||id.startsWith('entrophon:')?'Entrophon':id.startsWith('psylab:')?'Psy Lab':id.startsWith('schwebwerk:')?'Aetherloom':id.startsWith('holomorph:')?'Holomorph':id.startsWith('nodal:')?'Nodal':id.startsWith('sample:')?'Samples':'Classic';
  /* Take one snapshot at the start of a recording. The same layout drives the setup hint, track names and connections, including late arrivals. */
  function layout(sounds,/** @type {string[]} */ parts){
    const w=family(sounds?.waveStarter),k=family(sounds?.keyboard),classic=(/** @type {string} */ f)=>f==='Classic'||f==='Samples';
    const shared=w===k?w:classic(w)&&classic(k)?'Classic / Samples':'';
    const combined=!!shared&&parts.includes('wave')&&parts.includes('keyboard');
    const psy=parts.includes('psylab');
    const hasWave=parts.includes('wave')||(psy&&w==='Psy Lab'),hasKeys=parts.includes('keyboard')||(psy&&k==='Psy Lab');
    const hint=!hasWave||!hasKeys
      ?[hasWave?'Wave Starter: '+w:'',hasKeys?'Keyboard: '+k:''].filter(Boolean).join(' · ')
      :shared?'Wave Starter and Keyboard both use '+shared+': one track.':'Wave Starter: '+w+' · Keyboard: '+k+': separate tracks.';
    const name=p=>p.id==='wave'?(combined?shared+' · Wave Starter + Keyboard':w+' · Wave Starter'):p.id==='keyboard'?k+' · Keyboard':p.name;
    return {combined,hint,name};
  }
  function describe(){const s=source();return s?.sounds?layout(s.sounds,setup.parts).hint:''}
  let setup={mode:'roles',roles:ROLES.map(r=>r.id),parts:PARTS.map(p=>p.id),tap:'after-eq',withTake:false};
  let state={phase:'idle',ms:0,message:'',stems:[],maxMs:maxSecondsNow()*1000,setup};
  let session=null,timer=0,lastKept=null;
  const emit=patch=>{state={...state,...patch};for(const fn of listeners)try{fn(state)}catch{}};
  function configure(patch={}){
    if(session||state.phase==='recording'||state.phase==='starting'||state.phase==='finalizing'||state.phase==='sending')return state.setup;
    const roles=Array.isArray(patch.roles)?ROLES.map(r=>r.id).filter(id=>patch.roles.includes(id)):setup.roles;
    const parts=Array.isArray(patch.parts)?PARTS.map(p=>p.id).filter(id=>patch.parts.includes(id)):setup.parts;
    const mode=patch.mode==='roles'||patch.mode==='instruments'?patch.mode:setup.mode;
    const tap=patch.tap==='before-eq'||patch.tap==='after-eq'?patch.tap:setup.tap;
    setup={mode,roles,parts,tap,withTake:patch.withTake===true||patch.withTake===false?patch.withTake:setup.withTake};emit({setup});return setup;
  }
  const source=()=>{try{return globalThis.__XenLiveStemSource?.get?.()||null}catch{return null}};
  function ready(/** @type {AudioContext} */ ctx){
    let p=moduleByContext.get(ctx);if(p)return p;
    p=(async()=>{
      const code='('+__xenStemsWorkletModule.toString()+')();';
      try{await __xenAddWorkletModule(ctx,code)}
      catch(error){throw error??Error('Stem recorder worklet could not be loaded.')}
    })();
    moduleByContext.set(ctx,p);p.catch(()=>{if(moduleByContext.get(ctx)===p)moduleByContext.delete(ctx)});
    return p;
  }
  function teardown(s){
    if(timer){clearInterval(timer);timer=0}
    if(!s)return;
    try{s.ctx.removeEventListener('statechange',s.onState)}catch{}
    try{s.unwatch?.()}catch{}
    for(const k of s.connected){try{k.from.disconnect(k.to,0,k.input)}catch{}}
    try{s.neg?.disconnect()}catch{}
    try{s.node.port.postMessage({kind:'dispose'})}catch{}
    try{s.node.disconnect();s.node.port.onmessage=null}catch{}
  }
  /* options.extra: ['premaster'] adds the premaster sum as an additional stem (diagnostics / null test only; never sent to the Multitrack). */
  async function start(options={}){
    if(session||state.phase==='recording'||state.phase==='finalizing')throw Error('A stem recording is already running.');
    const refuse=(/** @type {string} */ message)=>{emit({phase:'error',message});throw Error(message)};
    const src=source();
    if(!src?.ctx||!src.roleGains)refuse('Start the Live Room audio (Power) before recording stems.');
    const /** @type {AudioContext} */ ctx=src.ctx;if(ctx.state!=='running')refuse('The audio engine is not running.');
    const extra=Array.isArray(options.extra)?options.extra:[];
    const mode=(options.mode||setup.mode)==='instruments'?'instruments':'roles';
    const parts=Array.isArray(options.parts)?options.parts:setup.parts;
    const plan=layout(src.sounds,parts);
    /** @type {import('../ts/live/recording').StemTap[]} */
    let taps;
    /** @type {any[]} */
    let chosen;
    if(mode==='roles'){
      const want=Array.isArray(options.roles)?options.roles:setup.roles;chosen=ROLES.filter(r=>want.includes(r.id));
      if(!chosen.length)refuse('Select at least one stem to record.');
      const pre=(options.tap||setup.tap)==='before-eq';
      if(pre&&!src.splices)refuse('The Live Room mixer is not ready.');
      taps=chosen.map(r=>({id:r.id,name:r.name+(pre?' (pre-EQ)':''),node:pre?src.splices[r.id]:src.roleGains[r.id],pre}));
      for(const id of extra)if(id==='premaster'&&src.premaster)taps.push({id:'premaster',name:'Premaster (diagnostic)',node:src.premaster,diagnostic:true});
      if(taps.slice(0,chosen.length).some(t=>!t.node))refuse('The Live Room mixer is not ready.');
    }else{
      chosen=PARTS.filter(p=>parts.includes(p.id));
      if(!chosen.length)refuse('Select at least one stem to record.');
      if(!src.splices||!src.inputs||typeof __XenLoopRec==='undefined')refuse('The Live Room mixer is not ready.');
      taps=chosen.map(p=>({id:p.id,name:plan.name(p),part:p}));
      if(extra.includes('presum'))taps.push({id:'presum',name:'Pre-EQ sum (diagnostic)',part:{presum:true},diagnostic:true});
    }
    emit({phase:'starting',ms:0,message:'Preparing stems…',stems:[]});
    const sinks=[];let /** @type {AudioWorkletNode | null} */ node=null;const connected=[];
    try{
      /* leftovers of a crashed stem recording (never listed as master archives) are removed first */
      try{await __xenLongMasterPCM.purgeStems(0)}catch{}
      await ready(ctx);
      for(const t of taps)sinks.push(await __xenLongMasterPCM.create(ctx.sampleRate,{kind:'stem',stem:t.id}));
      const maxSec=maxSecondsNow();
      emit({maxMs:maxSec*1000});
      node=new AudioWorkletNode(ctx,'xensonar-stems-pcm-v1',{numberOfInputs:taps.length,numberOfOutputs:0,channelCount:2,channelCountMode:'explicit',channelInterpretation:'speakers',
        processorOptions:{stems:taps.length,maxFrames:Math.round(maxSec*ctx.sampleRate)}});
    }catch(error){for(const s of sinks)await s.discard().catch(()=>{});try{node?.disconnect()}catch{}emit({phase:'error',message:String(error?.message||error)});throw error}
    /** @type {import('../ts/live/recording').StemRecording} */
    const s=session={ctx,node,taps,sinks,connected,peaks:null,done:null,startedAt:0,bpm:null,name:String(options.name||'').trim()||'xensonar-stems',silent:[],error:null,sent:[],finishing:null,keep:!!options.keep,forTake:!!options.forTake};
    try{const live=Number(__XenMainRoomSessionBridge.liveClock().bpm);s.bpm=live>0?live:null}catch{}
    let doneResolve;s.doneP=new Promise(r=>{doneResolve=r});
    node.port.onmessage=e=>{
      const m=e.data;if(!m)return;
      if(m.kind==='chunk'){
        const sink=sinks[m.stem];
        try{sink.append(m.data.slice(0,m.frames*8),m.frames)}catch(error){s.error=s.error||error;try{node.port.postMessage({kind:'stop'})}catch{}}
        try{node.port.postMessage({kind:'recycle',stem:m.stem,data:m.data},[m.data])}catch{}
      }else if(m.kind==='done'){s.done=m;doneResolve(m);if(state.phase==='recording')finish().catch(()=>{})}
      else if(m.kind==='error'){s.error=s.error||Error(m.message);doneResolve(null);if(state.phase==='recording')finish().catch(()=>{})}
    };
    const link=(/** @type {AudioNode} */ from,/** @type {AudioWorkletNode} */ to,/** @type {number} */ input)=>{from.connect(to,0,input);connected.push({from,to,input})};
    if(mode==='roles')taps.forEach((t,i)=>link(/** @type {AudioNode} */ (t.node),node,i));
    else{
      const idx=(/** @type {string} */ id)=>taps.findIndex(t=>t.id===id),kindIdx=new Map();
      for(const t of taps)if(t.part.kind)kindIdx.set(t.part.kind,idx(t.id));
      const restI=idx('rest'),psyI=idx('psylab');
      if(plan.combined)kindIdx.set('keyboard',kindIdx.get('wave'));
      /* "Other" = main + space inputs - the instrument stems that have their own track: the kind nodes feed a -1 gain into the same input, Web Audio sums the connections (no worklet change) */
      if(restI>=0){s.neg=ctx.createGain();s.neg.gain.value=-1;s.neg.connect(node,0,restI)}
      const bus=d=>d===src.inputs.main||d===src.inputs.space;
      /* LIVE-LANE-01: every live synth is a lane tap; its family (if named) picks its own track, e.g. Psy Lab */
      const wire=rec=>{const i=rec.family==='psylab'&&psyI>=0?psyI:kindIdx.get(rec.kind);if(i===undefined)return;link(rec.node,node,i);if(s.neg&&bus(rec.destination))link(rec.node,s.neg,0)};
      for(const rec of __XenLoopRec.kindTaps(ctx))wire(rec);
      for(const t of taps){const i=idx(t.id);if(t.part.role)link(src.splices[t.part.role],node,i);if(t.part.presum)for(const role of['main','drone','rhythm','space'])link(src.splices[role],node,i)}
      if(restI>=0){link(src.splices.main,node,restI);link(src.splices.space,node,restI)}
      /* a kind node that appears while recording (e.g. the first particle) is wired the moment it is created */
      const offKinds=__XenLoopRec.watchKindTaps(ctx,rec=>{if(session===s)wire(rec)});
      s.unwatch=offKinds;
    }
    /* Power off / engine suspended while recording: keep what was captured and hand it over */
    s.onState=()=>{if(session===s&&ctx.state!=='running'&&state.phase==='recording')finish().catch(()=>{})};try{ctx.addEventListener('statechange',s.onState)}catch{}
    node.port.postMessage({kind:'start',startFrame:Math.round((ctx.currentTime+.05)*ctx.sampleRate)});
    s.startedAt=performance.now();
    timer=setInterval(()=>{if(session===s&&state.phase==='recording')emit({ms:Math.min(state.maxMs,Math.round(performance.now()-s.startedAt))})},250);
    emit({phase:'recording',ms:0,message:'Recording stems…',mode,stems:taps.filter(t=>!t.diagnostic).map(t=>({id:t.id,name:t.name,peak:null}))});
    return s;
  }
  function frameNow(s){return Math.round((s.ctx.currentTime+.02)*s.ctx.sampleRate)}
  /* stop at one sample-exact frame for every stem, write the archives, then (unless keep) send the audible stems to the Multitrack */
  /* hand the audible stems to the Multitrack (one track each), delete the archives, report; shared by the Stems button and "Send to Multitrack" of a take recorded with stems */
  async function deliver(s,stems,/** @type {number} */ seconds){
    emit({phase:'sending',ms:Math.round(seconds*1000),message:'Sending stems to the Multitrack…',stems:stems.filter(x=>!x.diagnostic).map(x=>({id:x.id,name:x.name,peak:x.peak}))});
    try{
      const inbox=globalThis.__XenMultitrackInbox;if(!inbox)throw Error('Multitrack is not available in this build.');
      const audible=stems.filter(x=>!x.diagnostic&&x.peak>1e-5),silent=stems.filter(x=>!x.diagnostic&&!(x.peak>1e-5));
      if(!audible.length)throw Error('All stems are silent: nothing was sent.');
      for(const x of audible){
        const blob=await __xenLongMasterPCM.exportWhole(x.meta);
        await inbox.sendBlob({blob,name:s.name+' · '+x.name,origin:'live-room-stems',bpm:s.bpm,startBeat:0});
        s.sent.push(x.id);
      }
      for(const x of stems){try{await __xenLongMasterPCM.remove(x.meta.id,x.meta.parts)}catch{}}
      window.dispatchEvent(new CustomEvent('xensonar:multitrack:roundtrip-navigate',{detail:{room:'MULTITRACK'}}));
      const mm=Math.floor(seconds/60),ss=String(Math.round(seconds%60)).padStart(2,'0');
      session=null;emit({phase:'done',message:`${audible.length} stems (${mm}:${ss}) sent to the Multitrack as new tracks`+(silent.length?` · silent, not sent: ${silent.map(x=>x.name).join(', ')}`:'')+(audible.length===1?' · only this stem carried sound (a track exists only for a stem that is not silent; one synth shared by Wave Starter and Keyboard is one track)':'')+(s.bpm?` · ${Math.round(s.bpm*100)/100} BPM`:'')+'.',stems:stems.filter(x=>!x.diagnostic).map(x=>({id:x.id,name:x.name,peak:x.peak}))});
      return {sent:audible.map(x=>x.id),silent:silent.map(x=>x.id),seconds,message:state.message};
    }catch(error){
      /* the stems stay safe in the browser archive; nothing is deleted when the hand-over failed */
      session=null;emit({phase:'error',message:'Sending stems failed: '+String(error?.message||error)+' The stems are kept in the browser archive.'});return null;
    }
  }
  async function finish(){
    const s=session;if(!s)return null;
    if(s.finishing)return s.finishing;
    s.finishing=(async()=>{
      emit({phase:'finalizing',message:'Writing stems…'});
      /* a running engine stops every stem at one sample-exact frame; a suspended / closed engine cannot advance its clock, so the worklet is told to stop where it is */
      if(!s.done){try{s.node.port.postMessage(s.ctx.state==='running'?{kind:'stopAt',frame:frameNow(s)}:{kind:'stop'})}catch{}}
      await Promise.race([s.doneP,new Promise(r=>setTimeout(()=>r(null),3000))]);
      teardown(s);
      const metas=[];
      try{for(const sink of s.sinks)metas.push(await sink.finish())}catch(error){s.error=s.error||error}
      const peaks=s.done?.peaks||[];
      s.metas=metas;s.peaks=peaks;
      if(s.error||!s.done||!(s.done.frames>0)){
        for(const sink of s.sinks)await sink.discard().catch(()=>{});
        const msg=s.error?String(s.error.message||s.error):'Nothing was recorded.';
        session=null;emit({phase:'error',message:'Stem recording failed: '+msg,stems:[]});return null;
      }
      const seconds=s.done.frames/s.ctx.sampleRate;
      const stems=s.taps.map((t,i)=>({id:t.id,name:t.name,peak:peaks[i]??0,diagnostic:!!t.diagnostic,meta:metas[i]}));
      if(s.keep){lastKept=s;session=null;emit({phase:'kept',ms:Math.round(seconds*1000),message:s.forTake?'Stems of the take kept: "Send to Multitrack" sends them as separate tracks.':'Stems kept (no send).',stems:stems.map(x=>({id:x.id,name:x.name,peak:x.peak}))});return {session:s,stems,seconds};}
      return deliver(s,stems,seconds);
    })();
    return s.finishing;
  }
  /* STEMS-05: the Rec / Enough! button of the Master Recording. With "Rec also records stems" on, the stems run along with the take and are kept; "Send to Multitrack" of that take then sends
     the stems (separate tracks) instead of the one stereo file. A new take always drops stems of an earlier one first. */
  let takeLive=false;
  async function discardKept(){const s=lastKept;lastKept=null;if(!s)return;for(const m of s.metas||[]){try{await __xenLongMasterPCM.remove(m.id,m.parts)}catch{}}}
  function followTake(/** @type {boolean} */ active){
    if(active===takeLive)return;takeLive=active;
    if(active){void discardKept();if(!setup.withTake)return;if(session||state.phase==='starting'||state.phase==='finalizing'||state.phase==='sending')return;start({keep:true,forTake:true}).catch(()=>{});return}
    if(session&&session.forTake&&(state.phase==='recording'||state.phase==='starting'))finish().catch(()=>{});
  }
  const hasKept=()=>!!lastKept&&!!lastKept.forTake&&!session;
  async function sendKept(opts={}){
    const s=lastKept;if(!s||!s.forTake||session)return null;lastKept=null;
    if(opts.name)s.name=String(opts.name).slice(0,80);
    const stems=s.taps.map((t,i)=>({id:t.id,name:t.name,peak:s.peaks?.[i]??0,diagnostic:!!t.diagnostic,meta:s.metas[i]})),seconds=s.done.frames/s.ctx.sampleRate;
    session=s;const r=await deliver(s,stems,seconds);if(!r){session=null;lastKept=s}return r||null;
  }
  async function cancel(){
    const s=session;if(!s)return;
    session=null;teardown(s);
    for(const sink of s.sinks)await sink.discard().catch(()=>{});
    emit({phase:'idle',ms:0,message:'',stems:[]});
  }
  function reset(){if(!session)emit({phase:'idle',ms:0,message:'',stems:[]})}
  const api={roles:ROLES,parts:PARTS,describe,followTake,hasKept,sendKept,get maxSeconds(){return maxSecondsNow()},configure,start,stop:()=>finish(),cancel,reset,snapshot:()=>{/* must stay referentially stable for useSyncExternalStore (a fresh object per call = React #185 loop) */const maxMs=maxSecondsNow()*1000;if(state.maxMs!==maxMs)state={...state,maxMs};return state},subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)},
   /* test access (read-only views of the finished session; the archives of a kept session are readable through __xenLongMasterPCM) */
   __session:()=>session,__lastKept:()=>lastKept};
  try{globalThis.__XenStemRecorder=api}catch{}
  return api;
})();
