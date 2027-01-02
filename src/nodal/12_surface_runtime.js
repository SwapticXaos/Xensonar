// Read-only arrival estimates in nominal simulation frames. Geometry is only
// a preparation hint; actual collision detection, sound timing and motion stay
// with the field. Linear prediction may be overtaken by drift or another hit.
/**
 * @param {Xen.LiveAgent[]} agents
 * @param {import('../ts/nodal/surface').FieldPrediction | null | undefined} prediction
 * @param {number} baseSpeed field pixels per frame
 * @param {(direction: any) => number} sectorAngle
 * @returns {Xen.LiveAgent[]} those struck first come first
 */
function nodalImpactPreparationOrder(agents,prediction,baseSpeed,sectorAngle){
  if(!prediction?.state||!Number.isFinite(baseSpeed)||baseSpeed<=0)return agents;
  const field=prediction.state,now=prediction.frameNowMs,enabled=prediction.params?.agentEnabled;
  const rows=agents.slice(0,32).map((agent,index)=>({agent,index,arrival:Infinity}));
  /** Frames until the wave strikes the particle. */
  function arrival(/** @type {Xen.LiveAgent} */ agent,/** @type {import('../ts/live/liveState').LiveWave} */ wave){
    const x=agent.x-wave.x,y=agent.y-wave.y,r=wave.radius;
    if(![x,y,r,wave.maxRadius].every(Number.isFinite)||wave.life<=0||r>wave.maxRadius+8)return Infinity;
    const vx=Number.isFinite(agent.vx)?agent.vx:0,vy=Number.isFinite(agent.vy)?agent.vy:0;
    const distance=Math.hypot(x,y);if(distance<r-8)return Infinity;
    if(distance<=r+8)return 0;
    const radius=r+8,A=vx*vx+vy*vy-baseSpeed*baseSpeed,B=2*(x*vx+y*vy-radius*baseSpeed),C=x*x+y*y-radius*radius;
    let t=Infinity;
    if(Math.abs(A)<1e-12){if(B<0)t=-C/B;}
    else{
      const discriminant=B*B-4*A*C;
      if(discriminant>=0){
        const q=-.5*(B+(B<0?-1:1)*Math.sqrt(discriminant)),a=q/A,b=q===0?Infinity:C/q;
        if(a>=0)t=a;if(b>=0)t=Math.min(t,b);
      }
    }
    return t<=Math.max(0,(wave.maxRadius+8-r)/baseSpeed)?t:Infinity;
  }
  for(const row of rows){
    const {agent,index}=row;
    if(enabled?.[index]===false||agent.lastHit===Infinity)continue;
    for(const [waves,sector]of /** @type {[import('../ts/live/liveState').LiveWave[], boolean][]} */ ([[field.ripples??[],false],[field.sectorPulses??[],true]])){
      // Bound speculative geometry, never the number of actual sounding hits.
      for(let j=Math.max(0,waves.length-16);j<waves.length;j++){
        const wave=waves[j];if(sector&&wave.hitAgents?.includes(index))continue;
        const t=arrival(agent,wave);if(!Number.isFinite(t)||t>=row.arrival)continue;
        if(!sector&&Number.isFinite(now)&&Number.isFinite(agent.lastHit)&&/** @type {number} */ (now)+t*(1000/60)-agent.lastHit<=400)continue;
        if(sector){
          if(typeof sectorAngle!=='function')continue;
          const angle=Math.atan2(agent.y-wave.y+(agent.vy??0)*t,agent.x-wave.x+(agent.vx??0)*t),direction=sectorAngle(wave.direction);
          const delta=Math.atan2(Math.sin(angle-direction),Math.cos(angle-direction));
          if(!Number.isFinite(delta)||Math.abs(delta)>Math.PI/4)continue;
        }
        row.arrival=t;
      }
    }
  }
  rows.sort((a,b)=>a.arrival-b.arrival||a.index-b.index);
  return rows.map(row=>row.agent);
}
/* Direct Nodal V1/V2 synthesis. Selection owns all preparation. Wave and particle
   share ONE processor and ONE bounded budget; attacks never queue or steal tails. */
/* XenSonar NH-01C EXPERIMENTAL: audio-frame PCM hold reader, NOT a release-fidelity certification.
 * There is one AudioWorkletProcessor per AudioContext; trigger events share it.
 * No per-step AudioNodes; 1 reader per held key; key-up changes the sole reader's release envelope.
 */
function xenNodalHoldProcessorFactory(){
  class XenNodalHoldPCMProcessor extends AudioWorkletProcessor{
    constructor(){
      super();
      /** @type {Map<string, import('../ts/nodal/holdPcmTrial').HoldTemplate>} */ this.templates=new Map();
      /** @type {Map<string, import('../ts/nodal/holdPcmTrial').HoldReaderVoice>} */ this.voices=new Map();
      /** @type {import('../ts/nodal/holdPcmTrial').HoldReaderEvent[]} */ this.queue=[];
      this.totalBytes=0;
      this.counts={triggers:0,retired:0,missed:0,missing:0,peakReaders:0,mutedSampleFrames:0,late:0,expired:0,released:0};
      this.port.onmessage=ev=>this.message(ev.data);
    }
    message(/** @type {import('../ts/nodal/holdPcmTrial').ToHoldReader} */ d){
      if(!d||typeof d.type!=='string')return;
      if(d.type==='template'){
        if(typeof d.id!=='string'||d.id.length>256||!Number.isFinite(d.frames)||d.frames<=0||d.frames>sampleRate*16||!(d.left instanceof Float32Array)||d.left.length!==d.frames||!(d.right instanceof Float32Array)||d.right.length!==d.frames)return;
        const bytes=d.frames*8;
        if(bytes>16*1024*1024)return;
        const old=this.templates.get(d.id);if(old){this.totalBytes-=old.bytes;this.templates.delete(d.id);}
        // LRU eviction only impacts future triggers, never a currently playing reader.
        while(this.totalBytes+bytes>16*1024*1024||this.templates.size>=8){
          const id=this.templates.keys().next().value;if(id===undefined)break;
          this.totalBytes-=/** @type {import('../ts/nodal/holdPcmTrial').HoldTemplate} */ (this.templates.get(id)).bytes;this.templates.delete(id);this.port.postMessage({type:'template-evicted',id});
        }
        this.templates.set(d.id,{left:d.left,right:d.right,bytes,frames:d.frames});this.totalBytes+=bytes;
        this.port.postMessage({type:'template-ready',id:d.id});return;
      }
      if(d.type==='trigger'){
        if(typeof d.key!=='string'||d.key.length>128||!Number.isSafeInteger(d.frame)||!Number.isFinite(d.interval)||d.interval<64||d.interval>sampleRate*16)return;
        if(!this.templates.has(d.id)){this.counts.missing++;this.port.postMessage({type:'no-template',id:d.id});return;}
        if(!this.voices.has(d.key)&&!this.queue.some(x=>x.key===d.key)&&this.voices.size+this.queue.length>=8){this.counts.missed++;this.port.postMessage({type:'voice-limit',key:d.key});return;}
        this.queue.push({type:'trigger',key:d.key,id:d.id,frame:d.frame,interval:d.interval});
        this.queue.sort((a,b)=>a.frame-b.frame);return;
      }
      if(d.type==='release'){
        if(typeof d.key!=='string'||!Number.isSafeInteger(d.frame))return;
        this.queue=this.queue.filter(x=>!(x.type==='trigger'&&x.key===d.key&&x.frame>=d.frame));
        this.queue.push({type:'release',key:d.key,frame:d.frame,releaseFrames:Math.max(64,Math.min(sampleRate*3,Math.round(d.releaseFrames||sampleRate*.2)))});
        this.queue.sort((a,b)=>a.frame-b.frame);return;
      }
      if(d.type==='release-all'){
        this.queue=this.queue.filter(x=>x.type!=='trigger');
        for(const [key] of this.voices)this.queue.push({type:'release',key,frame:Math.max(currentFrame,Math.round(d.frame||currentFrame)),releaseFrames:Math.max(64,Math.min(sampleRate*3,Math.round(d.releaseFrames||sampleRate*.2)))});
        this.queue.sort((a,b)=>a.frame-b.frame);return;
      }
      if(d.type==='stop'){
        if(typeof d.key==='string'){this.voices.delete(d.key);this.queue=this.queue.filter(x=>x.key!==d.key);}
        else {this.voices.clear();this.queue.length=0;}
        return;
      }
      if(d.type==='stats')this.port.postMessage({type:'stats',counts:{...this.counts},voices:this.voices.size,templates:this.templates.size,bytes:this.totalBytes});
    }
    /** Everything that is due at this frame. */
    advance(/** @type {number} */ frame){
      while(this.queue.length&&this.queue[0].frame<=frame){
        const ev=/** @type {import('../ts/nodal/holdPcmTrial').HoldReaderEvent} */ (this.queue.shift());
        if(ev.type==='release'){
          const v=this.voices.get(ev.key);if(v&&v.releaseFrame===Infinity){
            // Anchor key-up to its original AudioContext frame even when the
            // control-port message arrives late. Do not revive the level of a
            // reader that has already entered its rhythmic gate fade.
            const age=Math.max(0,frame-ev.frame);
            const releaseGain=age>=ev.releaseFrames?0:Math.pow(1-age/ev.releaseFrames,2);
            const atKeyUp=Math.max(0,Math.min(1,(v.gateFrame-ev.frame)/v.fade));
            const atDelivery=Math.max(0,Math.min(1,(v.gateFrame-frame)/v.fade));
            v.releaseFrame=ev.frame;v.releaseLength=ev.releaseFrames;
            v.releaseLevel=releaseGain>0?Math.min(atKeyUp,atDelivery/releaseGain):0;
            v.gateFrame=Infinity;this.counts.released++;}
          continue;
        }
        const tpl=this.templates.get(ev.id);if(!tpl){this.counts.missing++;continue;}
        // Never replay an expired attack in a later (potentially muted) step.
        const gateFrame=ev.frame+Math.round(ev.interval),lateFrames=frame-ev.frame;
        if(lateFrames>=ev.interval||lateFrames>=tpl.frames){this.counts.expired++;continue;}
        // A delayed port delivery retains the original timeline; catch up the PCM
        // read head rather than pushing the attack beyond its musical slot.
        if(this.voices.has(ev.key))this.counts.retired++;
        const fade=Math.min(Math.floor(ev.interval/3),Math.max(32,Math.round(sampleRate*.006)));
        this.voices.set(ev.key,{tpl,pos:Math.max(0,lateFrames),gateFrame,fade,
          releaseFrame:Infinity,releaseLength:0,releaseLevel:1});
        this.counts.triggers++;if(lateFrames>0)this.counts.late++;
        this.counts.peakReaders=Math.max(this.counts.peakReaders,this.voices.size);
      }
    }
    process(/** @type {Float32Array[][]} */ inputs,/** @type {Float32Array[][]} */ outputs){
      const keyboard=outputs[0],wave=outputs[1],left=keyboard?.[0],right=keyboard?.[1];if(!left)return true;
      const wLeft=wave?.[0],wRight=wave?.[1];const n=left.length;
      // Use the AudioWorklet's authoritative frame clock, never an invented bar clock.
      // NODAL-CLOCK: Chromium sometimes hands process() the previous quantum's currentFrame under main-thread graph changes
      // (F, F+128, F+128, F+384); gates, fades and releases would then jump by a block. The render clock never stands still
      // or runs backwards; otherwise it is currentFrame.
      const base=this.clockFrame===undefined?currentFrame:Math.max(currentFrame,this.clockFrame+this.clockLength);
      this.clockFrame=base;this.clockLength=n;
      for(let i=0;i<n;i++){
        const at=base+i;this.advance(at);
        let l=0,r=0,wl=0,wr=0;
        for(const [key,v]of this.voices){
          if(v.pos>=v.tpl.frames){this.voices.delete(key);this.counts.retired++;continue;}
          let gain=1;
          if(v.releaseFrame!==Infinity){const age=at-v.releaseFrame;
            if(age>=v.releaseLength){this.voices.delete(key);this.counts.retired++;continue;}
            gain=v.releaseLevel*Math.pow(Math.max(0,1-age/v.releaseLength),2);
          }else{
            const leftFrames=v.gateFrame-at;
            if(leftFrames<=0){this.voices.delete(key);this.counts.retired++;continue;}
            if(leftFrames<v.fade)gain=Math.max(0,leftFrames/v.fade);
          }
          const a=v.tpl.left[v.pos]*gain,b=v.tpl.right[v.pos]*gain;v.pos++;
          if(key.startsWith('wave:')){wl+=a;wr+=b;}else{l+=a;r+=b;}
        }
        left[i]=l;if(right)right[i]=r;
        if(wLeft)wLeft[i]=wl;if(wRight)wRight[i]=wr;
        if(l===0&&r===0&&wl===0&&wr===0)this.counts.mutedSampleFrames++;
      }
      return true;
    }
  }
  registerProcessor('xen-nodal-hold-pcm-nh01',XenNodalHoldPCMProcessor);
}

/* NH-01 opt-in host. Render original Nodal DSP in Worker; NO full synthesis per prepared hold step.
 * An incomplete preparation MUST fall back to the original note path (visible in stats).
 * Release waveform is approximated with the instrument's release duration, not exact arbitrary-keyup physical resonator state.
 */
const __XenNodalHoldPCM=(()=>{
 const /** @type {WeakMap<BaseAudioContext, import('../ts/nodal/holdPcmTrial').HoldDevice>} */ active=new WeakMap(),/** @type {Set<import('../ts/nodal/holdPcmTrial').HoldDevice>} */ devices=new Set();const ENABLED=(()=>{try{return new URLSearchParams(location.search).get('xenNodalHoldPCM')==='1'}catch{return false}})();
 // Optional rhythm-first comparison: NO new shared FX energy from prepared PCM.
 // Default preserves the full historic sends. Not applicable to cold legacy fallback.
 const DRY_PATTERN=ENABLED&&(()=>{try{return new URLSearchParams(location.search).get('xenNodalHoldDry')==='1'}catch{return false}})();
 const stats={prepared:0,pending:0,triggers:0,fallback:0,failed:0,releases:0,routeChanges:0,queueSuperseded:0,staleSuppressed:0};
 const frame=(/** @type {BaseAudioContext} */ ctx,/** @type {number} */ s)=>Math.round(s*ctx.sampleRate);
 const sec=(/** @type {BaseAudioContext} */ ctx,/** @type {number} */ atMs)=>ctx.currentTime+(atMs-performance.now())/1000;
 const valid=(/** @type {BaseAudioContext} */ ctx)=>ctx&&ctx.state==='running'&&ctx.audioWorklet&&typeof Worker==='function';
 /** @returns {import('../ts/nodal/holdPcmTrial').HoldDevice} */
 function device(/** @type {BaseAudioContext} */ ctx){let d=/** @type {import('../ts/nodal/holdPcmTrial').HoldDevice} */ (active.get(ctx));if(d)return d;
   d={ctx,node:null,promise:null,moduleLoaded:false,worker:null,workerURL:null,moduleURL:null,entries:new Map(),renders:new Map(),queue:new Map(),inflight:null,routes:{keyboard:[],wave:[]},heldKeys:new Map(),seenEpochs:new Map(),releasedEpochs:new Map(),generation:0,disposed:false};active.set(ctx,d);devices.add(d);
   const close=()=>{if(ctx.state!=='closed')return;d.disposed=true;d.generation++;try{d.worker?.terminate()}catch{}try{d.node?.disconnect()}catch{}
      if(d.workerURL)URL.revokeObjectURL(d.workerURL);if(d.moduleURL)URL.revokeObjectURL(d.moduleURL);d.entries.clear();d.queue.clear();d.heldKeys.clear();d.seenEpochs.clear();d.releasedEpochs.clear();devices.delete(d);ctx.removeEventListener('statechange',close);};
   ctx.addEventListener?.('statechange',close);return d;
 }
 /** Gives the worker its next job. */
 function drain(/** @type {import('../ts/nodal/holdPcmTrial').HoldDevice} */ d){
   if(!d.worker||d.inflight||d.disposed)return;
   while(d.queue.size){
     const [key,job]=/** @type {[string, import('../ts/nodal/holdPcmTrial').HoldRenderJob]} */ (d.queue.entries().next().value);d.queue.delete(key);
     if(d.entries.get(job.id)!==job.item||job.generation!==d.generation)continue;
     d.inflight=job.id;
     try{d.worker.postMessage({id:job.id,instrument:job.instrument,options:job.options,sampleRate:d.ctx.sampleRate});}
     catch(error){d.inflight=null;d.entries.delete(job.id);stats.failed++;continue;}
     return;
   }
 }
 /** Creates node and worker with the first sound. */
 async function ensure(/** @type {import('../ts/nodal/holdPcmTrial').HoldDevice} */ d){if(d.promise)return d.promise;const gen=d.generation;
   d.promise=(async()=>{
     if(!d.moduleLoaded){
       const code='('+xenNodalHoldProcessorFactory.toString()+')()';
       if(typeof __xenAddWorkletModule==='function')await __xenAddWorkletModule(d.ctx,code);
       else await d.ctx.audioWorklet.addModule('data:application/javascript;charset=utf-8,'+encodeURIComponent(code));
       d.moduleLoaded=true;
     }
     if(d.disposed)return false;
     if(gen!==d.generation){d.promise=null;if(d.queue.size)queueMicrotask(()=>{if(!d.disposed)void ensure(d)});return false;}
     d.node=new AudioWorkletNode(d.ctx,'xen-nodal-hold-pcm-nh01',{numberOfInputs:0,numberOfOutputs:2,outputChannelCount:[2,2]});
     d.node.port.onmessage=ev=>{const /** @type {import('../ts/nodal/holdPcmTrial').FromHoldReader} */ msg=ev.data;if(msg?.type==='template-ready'){const item=d.entries.get(msg.id);if(item)item.ready=true;}if(msg?.type==='template-evicted')d.entries.delete(msg.id);};
     const holdWorkerEntry=function(/** @type {typeof createNodalInstrumentModel} */ modelFn,/** @type {typeof createNodalSynthesisKernel} */ kernelFn){
       const model=modelFn(),dsp=kernelFn();
       self.onmessage=ev=>{const /** @type {import('../ts/nodal/holdPcmTrial').ToHoldRenderer} */ m=ev.data;try{const plan=model.compile(m.instrument);
         const pcm=dsp.render(plan,m.options,m.sampleRate);const left=pcm.left??pcm.pcm,right=pcm.right??pcm.pcm;
         self.postMessage({id:m.id,left,right,releaseSec:plan.articulation.releaseSec},[left.buffer,...(left===right?[]:[right.buffer])]);
       }catch(error){self.postMessage({id:m.id,error:String(error)})}};
     };
     if(typeof globalThis.__XenWorker?.spawnNodalKernel==='function'){
       const spawned=globalThis.__XenWorker.spawnNodalKernel(holdWorkerEntry,[createNodalInstrumentModel,createNodalSynthesisKernel],{name:'xensonar-nodal-hold-surface'});
       d.worker=spawned.worker;d.workerURL=spawned.url;
     }else{
       const worker='('+holdWorkerEntry.toString()+')('+createNodalInstrumentModel.toString()+','+createNodalSynthesisKernel.toString()+');';
       d.workerURL=URL.createObjectURL(new Blob([worker],{type:'application/javascript'}));d.worker=new Worker(d.workerURL);
     }
     /** @type {Worker} */ (d.worker).onmessage=ev=>{const /** @type {import('../ts/nodal/holdPcmTrial').FromHoldRenderer} */ m=ev.data,item=d.entries.get(m?.id);d.inflight=null;drain(d);if(!item||item.generation!==d.generation)return;
       if(m.error){d.entries.delete(m.id);stats.failed++;return;}
       const bytes=m.left.length*4+m.right.length*4;
       if(bytes>16*1024*1024){d.entries.delete(m.id);stats.failed++;return;}
       item.releaseSec=m.releaseSec;item.bytes=bytes;item.phase='transferring';
       // Transfer once into the AudioWorklet. PCM is not copied every step.
       /** @type {AudioWorkletNode} */ (d.node).port.postMessage({type:'template',id:m.id,left:m.left,right:m.right,frames:m.left.length},
         m.left.buffer===m.right.buffer?[m.left.buffer]:[m.left.buffer,m.right.buffer]);
       stats.prepared++;
     };
     /** @type {Worker} */ (d.worker).onerror=()=>{const failedId=d.inflight;d.inflight=null;if(failedId!==null&&failedId!==undefined){const item=d.entries.get(failedId);if(item&&item.generation===d.generation)d.entries.delete(failedId);}stats.failed++;drain(d);};drain(d);return true;
   })().catch(error=>{stats.failed++;d.promise=null;if(gen===d.generation&&!d.disposed){for(const job of d.queue.values())if(job.generation===gen&&d.entries.get(job.id)===job.item)d.entries.delete(job.id);d.queue.clear();}return false});return d.promise;
 }
 function route(/** @type {import('../ts/nodal/holdPcmTrial').HoldDevice} */ d,/** @type {string} */ lane,/** @type {AudioNode | undefined} */ main,/** @type {readonly (AudioNode | null | undefined)[] | undefined} */ aux){
   // Two stereo outputs on ONE reader Worklet; no shared-route rewire when
   // keyboard and Wellenstarter use different main/FX destinations.
   const index=lane==='wave'?1:0;
   const targets=/** @type {AudioNode[]} */ ([main,...(Array.isArray(aux)?aux:[])].filter((x,i,a)=>!!x&&a.indexOf(x)===i));
   const prior=d.routes[lane];
   if(targets.length===prior.length&&targets.every((x,i)=>x===prior[i]))return;
   try{/** @type {AudioWorkletNode} */ (d.node).disconnect(index)}catch{}
   for(const target of targets)try{/** @type {AudioWorkletNode} */ (d.node).connect(target,index)}catch{}
   d.routes[lane]=targets;stats.routeChanges++;
 }
 /**
  * One step of a held key; false = not from memory, play it the normal way.
  * @param {string} lane
  * @param {string} id
  * @param {Xen.NodalInstrument} instrument
  * @param {import('../ts/nodal/surface').SurfaceNote} opt
  * @param {BaseAudioContext} ctx
  * @returns {import('../ts/nodal/holdPcmTrial').NodalHoldPcmHandle | false}
  */
 function play(lane,id,instrument,opt,ctx){
   if(!ENABLED||!valid(ctx)||!instrument||!Number.isFinite(opt.nodalHoldIntervalMs)||!opt.nodalHoldKeyId||!['keyboard','wave'].includes(lane))return false;
   const hz=/** @type {number} */ (opt.frequency),interval=/** @type {number} */ (opt.nodalHoldIntervalMs);
   if(!Number.isFinite(hz)||hz<5||hz>12000||interval<4||interval>16000)return false;
   const d=device(ctx),key=lane+':'+opt.nodalHoldKeyId;
   const epoch=Number.isFinite(opt.nodalHoldGestureEpochMs)?/** @type {number} */ (opt.nodalHoldGestureEpochMs):0;
   const seen=d.seenEpochs.get(key);if(seen===undefined||epoch>seen)d.seenEpochs.set(key,epoch);
   if(d.releasedEpochs.has(key)&&epoch<=/** @type {number} */ (d.releasedEpochs.get(key))){stats.staleSuppressed++;return {id:'nh01-stale:'+key,isHoldPCM:true,isSuppressed:true,noteOff:()=>{}};}
   // Distinct gain/Hz/revision/sample rate/duration are distinct authentic Nodal render contracts.
   const duration=Math.max(.15,Math.min(12,interval/1000+Math.max(.1,instrument.articulation?.releaseSec||.2)));
   const cacheId=[id,hz,opt.gain??.5,ctx.sampleRate,duration,Number(instrument.seed)||0,instrument.articulation?.attackSec??0,instrument.articulation?.releaseSec??0].join('|');
   let item=/** @type {import('../ts/nodal/holdPcmTrial').HoldSound} */ (d.entries.get(cacheId));
   if(!item){
     // One newest unstarted render request per held key. Stale glissandi cannot
     // produce an unbounded background backlog or a stream of obsolete PCM.
     const prior=d.queue.get(key);
     if(prior){d.queue.delete(key);d.entries.delete(prior.id);stats.queueSuperseded++;}
     if(d.entries.size>=8){
       for(const [oldId,old] of d.entries){
         if(oldId===d.inflight||oldId===cacheId)continue;
         d.entries.delete(oldId);break;
       }
     }
     if(d.entries.size>=8){stats.fallback++;return false;}
     item={id:cacheId,generation:d.generation,ready:false,phase:'rendering',bytes:0};d.entries.set(cacheId,item);stats.pending++;
     d.queue.set(key,{id:cacheId,item,generation:d.generation,instrument,
       options:{frequency:hz,velocity:.8,gain:opt.gain??.5,seed:instrument.seed,durationSec:duration}});
     void ensure(d).then(ok=>{if(ok&&item.generation===d.generation)drain(d)});
   }
   if(!item.ready||!d.node){stats.fallback++;return false;}
   if(!d.heldKeys.has(key)&&d.heldKeys.size>=8){stats.fallback++;return false;}
   if(d.entries.size>8){for(const [k,v]of d.entries){if(k===cacheId)continue;d.entries.delete(k);if(d.entries.size<=8)break;}}
   route(d,lane,opt.output,DRY_PATTERN?[]:opt.auxTargets);
   // Use the already validated Nodal AudioContext startSec, not a fresh DOM timestamp.
   const target=Number.isFinite(opt.startSec)?/** @type {number} */ (opt.startSec):(Number.isFinite(opt.nodalHoldStartAtMs)?sec(ctx,/** @type {number} */ (opt.nodalHoldStartAtMs)):ctx.currentTime+.008);
   const start=Math.max(ctx.currentTime,target);
   d.heldKeys.set(key,{epoch,releaseSec:Math.max(.001,Math.min(3,instrument.articulation?.releaseSec??.18))});
   d.node.port.postMessage({type:'trigger',key,id:cacheId,frame:frame(ctx,start),interval:Math.round(ctx.sampleRate*interval/1000)});
   stats.triggers++;
   return {id:'nh01:'+key,isHoldPCM:true,noteOff:()=>release(lane,opt.nodalHoldKeyId)};
 }
 /** Key up; without a key: all of them. */
 function release(/** @type {string} */ lane,/** @type {string | null | undefined} */ keyId){if(!ENABLED)return;
   for(const d of devices){if(d.disposed)continue;
     if(!keyId){for(const [key,epoch] of d.seenEpochs)d.releasedEpochs.set(key,epoch);d.heldKeys.clear();if(d.node)d.node.port.postMessage({type:'release-all',frame:frame(d.ctx,d.ctx.currentTime),releaseFrames:Math.round(d.ctx.sampleRate*.18)});continue;}
     const key=lane+':'+keyId,held=d.heldKeys.get(key),releaseSec=held?.releaseSec??.18;d.heldKeys.delete(key);
     if(d.seenEpochs.has(key))d.releasedEpochs.set(key,/** @type {number} */ (d.seenEpochs.get(key)));
     if(d.releasedEpochs.size>64)d.releasedEpochs.delete(/** @type {string} */ (d.releasedEpochs.keys().next().value));
     if(d.node)d.node.port.postMessage({type:'release',key,frame:frame(d.ctx,d.ctx.currentTime),releaseFrames:Math.round(d.ctx.sampleRate*releaseSec)});
   }stats.releases++;
 }
 function stopAll(){for(const d of devices){d.generation++;d.entries.clear();d.queue.clear();d.heldKeys.clear();d.seenEpochs.clear();d.releasedEpochs.clear();d.node?.port.postMessage({type:'stop'});}}
 if(typeof window!=='undefined')window.__XenNodalHoldPCM=Object.freeze({status:()=>({enabled:ENABLED,dryPattern:DRY_PATTERN,...stats,contexts:devices.size}),stopAll});
 return Object.freeze({enabled:ENABLED,play,release,stopAll,status:()=>({...stats})});
})();

/** @param {import('../ts/nodal/surface').SurfaceParts} parts */
function createNodalSurfaceRuntime({library,live,model}) {
  const /** @type {Map<string, import('../ts/nodal/surface').LaneSlot>} */ lanes=new Map(),/** @type {Map<string, { lane: string, voice: import('../ts/nodal/surface').SurfaceVoice }>} */ /* by voice id */ heldVoices=new Map(),/** @type {Map<string, import('../ts/nodal/surface').SurfaceVoice>} */ /* by voice id */ liveVoices=new Map(), /** @type {Map<string, import('../ts/nodal/surface').PublishedRoute>} */ routeOwners=new Map(),
    // Held keys that the player's own clock repeats, by '<lane>:<key>'.
    /** @type {Map<string, import('../ts/nodal/surface').SurfaceVoice>} */ fallbackHoldVoices=new Map(),/** @type {Map<string, import('../ts/nodal/surface').HoldClockControl>} */ holdClockControls=new Map(),/** @type {Map<string, import('../ts/nodal/surface').HoldReady>} */ /* by lane */ holdReady=new Map();
  // Explicitly opt-in, bounded main-thread note-dispatch witness; no per-sample work.
  let noteTraceEnabled=false;
  const /** @type {import('../ts/nodal/surface').NoteTraceEvent[]} */ noteTraceEvents=[];
  /**
   * @param {string} lane
   * @param {string} id
   * @param {import('../ts/nodal/surface').SurfaceNote} opt
   * @param {import('../ts/nodal/surface').SelectedInstrument | import('../ts/nodal/surface').HoldReady | null | undefined} ready
   * @param {import('../ts/nodal/surface').SurfaceVoice | null} voice
   * @param {string} path
   * @param {string} [reason]
   */
  function traceNodalNote(lane,id,opt,ready,voice,path,reason){
    if(!noteTraceEnabled)return;
    const sound=ready?.instrument??null;
    let /** @type {import('../ts/nodal/surface').NoteTraceEvent['identity']} */ identity=null;
    try{if(sound){const n=model.normalize(sound);identity={name:n.name,kernelVersion:n.kernelVersion,
      material:{stretch:n.material?.stretch??null,balance:n.material?.balance??null},
      semanticKey:model.semanticKey(n),nodes:n.nodes.length};}}catch(e){identity={error:String(e?.message??e)}}
    const slot=lanes.get(lane);
    const /** @type {import('../ts/nodal/surface').NoteTraceEvent} */ event={timestampMs:performance.now(),lane,playType:opt?.nodalHoldClock?'thunder-clock':opt?.nodalHoldKeyId?'hold-direct':'single-note',
      requestedId:id,selectedId:slot?.id??null,selectedReadyId:slot?.ready?.id??null,
      preparedId:ready?.id??null,programKey:/** @type {any} */ (ready)?.programKey==null?null:String(/** @type {any} */ (ready).programKey),
      identity,path,voiceId:voice?.id??null,backend:voice?.runtimeBackend?.()??voice?.backend??null,
      holdClock:!!opt?.nodalHoldClock,pcmReader:voice?.isHoldPCM===true,
      frequency:opt?.frequency??null,durationSec:opt?.durationSec??null,intervalMs:opt?.nodalHoldIntervalMs??null,
      reason:reason??null};
    noteTraceEvents.push(event);
    if(noteTraceEvents.length>96)noteTraceEvents.splice(0,noteTraceEvents.length-96);
  }
  function traceSnapshot(){return {enabled:noteTraceEnabled,events:noteTraceEvents.slice()};}
  function traceControl(/** @type {string} */ command){if(command==='start'){noteTraceEvents.length=0;noteTraceEnabled=true;return true;}
    if(command==='stop'){noteTraceEnabled=false;return true;}
    if(command==='clear'){noteTraceEvents.length=0;return true;}return false;}

  /** Cuts a held key at once. */
  function retireFallbackHold(/** @type {string} */ key){const voice=fallbackHoldVoices.get(key);if(!voice)return false;fallbackHoldVoices.delete(key);holdClockControls.delete(key);liveVoices.delete(voice.id);__xenCutOwnedVoice(voice);return true;}
   function muteFallbackHold(/** @type {string} */ lane,/** @type {string} */ keyId){if(keyId&&!fallbackHoldVoices.get(lane+':'+keyId)?.isHoldClock)retireFallbackHold(lane+':'+keyId);}
   function endFallbackHoldGesture(/** @type {string} */ lane,/** @type {string} */ keyId,/** @type {number} */ epoch){
     if(!disposed&&keyId&&Number.isFinite(epoch))owner?.player?.endHoldGesture?.(routeLane(lane),keyId,epoch);
   }
   /** Key up: held keys of the lane, or this one, ring out. */
   function releaseFallbackHold(/** @type {string} */ lane,/** @type {string | undefined} */ keyId){const prefix=lane+':';for(const [key,voice]of fallbackHoldVoices)if(key.startsWith(prefix)&&(!keyId||key===prefix+keyId)){fallbackHoldVoices.delete(key);holdClockControls.delete(key);liveVoices.delete(voice.id);voice.noteOff();}}
  // Keyboard owns a selection, while rendering through the existing Wave bus.
  const audioLane=(/** @type {string} */ slot)=>slot==='keyboard'?'wave':slot;
  // Physical routing is independent from admission: Keyboard shares Wave
  // headroom, never the destination of an already sounding Wave voice.
  const routeLane=(/** @type {string} */ slot)=>slot;
  // The Live Room configures the surface before the first note; until then `config` is null and most functions do nothing.
  let config=/** @type {import('../ts/nodal/surface').SurfaceConfig} */ (/** @type {unknown} */ (null)),disposed=false,/** @type {import('../ts/nodal/surface').PlayerOwner | null} */ owner=null,/** @type {import('../ts/nodal/surface').WaveGridPitches | null} */ preparedGrid=null,/** @type {import('../ts/nodal/surface').ParticleGridPitches | null} */ preparedParticleGrid=null,/** @type {Readonly<Record<string, number>>} */ placementState={};
  /** @type {(id: unknown) => id is string} */
  const isNodal=(/** @type {unknown} */ id)=>/** @type {boolean} */ (typeof id==='string'&&id.startsWith('nodal:'));
  // DSP units and global voice occupancy have different owners. One actual
  // voice consumes one global ticket; this processor accounts its real DSP class.
  // N20 uses the common measured N7 full-voice price. Natural tails retain
  // their ORIGINAL N5 price; neither running DSP nor physical tickets change.
  function surfaceCost(/** @type {Xen.NodalPlan} */ plan,rate=48000){return nodalLivePlanCosts(plan,rate).attack;}
  /* SOUND-PANEL-01: an instrument that is being changed in the "Edit" window and is not saved yet. */
  const /** @type {Map<string, Xen.NodalInstrument>} */ drafts=new Map();
  const /** @type {Map<string, symbol>} */ draftJobs=new Map();
  /**
   * The lanes change over when the new plan is ready, so no note is missed. False = a later change has replaced this one.
   * @param {string} id
   * @param {Xen.NodalInstrument | null} instrument null = back to the saved one; throws when it cannot be played
   */
  async function draft(id,instrument){
    if(disposed||!isNodal(id))return false;
    const job=Symbol(),context=config?.getContext();
    draftJobs.set(id,job);
    const current=()=>draftJobs.get(id)===job&&!disposed&&config?.getContext()===context;
    try{
      // Keep the previous recipe available until its replacement (including Reset) is ready.
      const next=instrument??saved(id);
      if(next&&context?.state==='running'){
        const player=await playerFor(context);
        if(!player||!current())return false;
        await player.prepare(next);
        if(!current())return false;
      }
      if(instrument)drafts.set(id,instrument);else drafts.delete(id);
      for(const [lane,slot]of lanes)if(slot.id===id){
        await select(lane,id);
        if(!current())return false;
      }
      return true;
    }catch(error){
      if(!current())return false;
      throw error;
    }finally{
      if(draftJobs.get(id)===job)draftJobs.delete(id);
    }
  }
  /** @returns {Xen.NodalInstrument | null} */
  function find(/** @type {string | null | undefined} */ id){
    return isNodal(id)?drafts.get(id)??saved(id):null;
  }
  /** @returns {Xen.NodalInstrument | null} */
  function saved(/** @type {string} */ id){
    if(id===__XenNodalFactoryTroodleKey)return __XenNodalBuiltinTroodle;
    {const factory=typeof __xenNodalFactoryInstrument==='function'?__xenNodalFactoryInstrument(id):null;if(factory)return factory}
    const owned=typeof __XenSongInstrumentDefinitions!=='undefined'?__XenSongInstrumentDefinitions.find(id):null;if(owned)return owned;
    try{return library.list().find(entry=>'nodal:'+entry.id+'@'+entry.revision===id)?.instrument??null;}
    catch{return null;}
  }
  /** Entries for a sound menu. */
  function options(/** @type {any[]} */ existing=[]){
    // Do not compile every library instrument on React render. The compiler
    // belongs to P2B's asynchronous preparation, not the dropdown.
    let /** @type {import('../ts/nodal/library').LibraryEntry[]} */ entries=[];try{entries=library.list();}catch{}
    const owned=typeof __XenSongInstrumentDefinitions!=='undefined'?__XenSongInstrumentDefinitions.options('nodal'):[];
    const factoryChoice = {value:__XenNodalFactoryTroodleKey,label:'troodle · Nodal + EQ (Factory)',hint:'7-node coupled-modal sound with original factory EQ · built in',originLabel:'Nodal'};
    return [...existing,...owned,factoryChoice,...entries.filter(entry=>!owned.some(option=>option.value==='nodal:'+entry.id+'@'+entry.revision)&&entry.instrument?.nodes?.some(n=>!n.muted))
      .map(entry=>({value:'nodal:'+entry.id+'@'+entry.revision,label:entry.instrument.name+' · Nodal',
        hint:'Direct synthesis · '+entry.instrument.nodes.length+' Nodes',originLabel:'Nodal Sound Design'}))];
  }
  // P3C: route/FX graph ownership is staged on the control side. Repeated
  // live notes may compare intent, but must not reconnect an unchanged graph.
  function sameRoute(/** @type {import('../ts/nodal/surface').PublishedRoute | undefined} */ route,/** @type {AudioNode} */ main,/** @type {AudioNode[]} */ aux,/** @type {AudioContext} */ context){
    if(!route||route.context!==context||route.main!==main||route.aux.length!==aux.length)return false;
    for(let i=0;i<aux.length;i++)if(route.aux[i]!==aux[i])return false;
    return true;
  }
  // Compare event destinations without normalization/allocations per attack.
  // Publication owns deduplication; the stable route is already prepared.
  const /** @type {readonly any[]} */ emptyAux=Object.freeze([]);
  function sameEventRoute(/** @type {import('../ts/nodal/surface').PublishedRoute | undefined} */ route,/** @type {AudioNode} */ main,/** @type {readonly (AudioNode | null | undefined)[]} */ aux,/** @type {AudioContext} */ context){
    if(!route||route.context!==context)return false;
    // Compare the same destination that the player actually connects.
    const requestedMain=main;
    main=typeof __XenLoopRec!=='undefined'?__XenLoopRec.route(context,routeLane(route.lane),/** @type {GainNode} */ (main)):main;
    if(route.main!==main)return false;
    let count=0;
    for(let i=0;i<aux.length;i++){
      const target=aux[i];if(!target||target===main||target===requestedMain)continue;
      let duplicate=false;for(let j=0;j<i;j++)if(aux[j]===target){duplicate=true;break;}
      if(duplicate)continue;
      if(!route.aux.includes(target))return false;count++;
    }
    return count===route.aux.length;
  }
  /**
   * Connects a lane to its output and effects; false = not possible now.
   * @param {string} lane
   * @param {AudioNode} main
   * @param {readonly (AudioNode | null | undefined)[]} [aux]
   * @param {AudioContext | null} [context]
   */
  function publishRoute(lane,main,aux=[],context=config?.getContext()){
    const key=routeLane(lane);
    if(disposed||!['wave','particle','keyboard'].includes(key)||!context||!main||!Array.isArray(aux))return false;
    // The control owner supplies a bus; note dispatch may already supply its
    // LoopRec/EQ input. Normalize before comparison, as player.route does.
    const requestedMain=main;
    main=typeof __XenLoopRec!=='undefined'?__XenLoopRec.route(context,key,/** @type {GainNode} */ (main)):main;
    const /** @type {AudioNode[]} */ targets=[];for(const target of aux)if(target&&target!==main&&target!==requestedMain&&!targets.includes(target))targets.push(target);
    const previous=routeOwners.get(key);
    const same=sameRoute(previous,main,targets,context);
    if(!same){routeOwners.set(key,{lane:key,main,aux:targets,context});if(typeof __XenSoundTrace!=='undefined')__XenSoundTrace.mark('fx-route-republished',key,{auxCount:targets.length,mainChanged:previous?.main!==main,contextChanged:previous?.context!==context},context);}
    const route=/** @type {import('../ts/nodal/surface').PublishedRoute} */ (routeOwners.get(key)),player=owner?.context===context?owner.player:null;
    if(player&&(!same||previous?.player!==player)){
      player.route?.(key,route.main,route.aux);
      route.player=player;
    }
    return true;
  }
  let observingDefinitions=false;
  function definitionsChanged(){
    if(disposed)return;__XenNodalHoldPCM.stopAll();clearHoldPreparations();preparedGrid=null;preparedParticleGrid=null;
    for(const [lane,slot]of lanes){const id=slot.id;slot.stamp++;slot.pending=null;releaseSelection(slot);if(isNodal(id))void select(lane,id);}
  }
  function observeDefinitions(){
    if(!observingDefinitions&&typeof window!=='undefined'){window.addEventListener('xensonar:song-instrument-definitions-changed',definitionsChanged);observingDefinitions=true;}
  }
  observeDefinitions();
  function configure(/** @type {import('../ts/nodal/surface').SurfaceConfig} */ next){config=next;disposed=false;preparedGrid=null;preparedParticleGrid=null;observeDefinitions();}

  /**
   * The player of this AudioContext; a new one if there is none, or the context has changed.
   * @returns {Promise<Xen.NodalPlayer | null>}
   */
  function playerFor(/** @type {AudioContext} */ context){
    if(owner?.context===context&&!owner.player?.snapshot?.().disposed)return /** @type {Promise<Xen.NodalPlayer | null>} */ (owner.promise);
    // One player generation owns its voice handles. Retire its handles before
    // creating another player (whose local voice IDs may start at voice-1).
    if(owner){clearHoldPreparations();releaseLive();owner.player?.dispose();}
    const /** @type {import('../ts/nodal/surface').PlayerOwner} */ current={context,player:null,promise:null};owner=current;
    current.promise=live.createPlayer(context,config.getOutput(context),{
      acquire:(cost,lane)=>!disposed&&owner===current&&(lane==='wave'||lane==='particle')?config.acquire(lane,1,context):null,
      onError:error=>{if(owner===current&&!disposed)config?.onError?.(error);},onEnded:id=>{if(owner===current){heldVoices.delete(id);liveVoices.delete(id);}}
    },{costForPlan:surfaceCost,tailCostForPlan:(plan,rate)=>nodalLivePlanCosts(plan,rate).tail,maxCost:16,maxVoices:32,tailCostScale:.75,preserveTails:true,prepareOnControl:true,separateLanes:true,separateKeyboard:true,sharedCapacity:true,priority:'secondary',rehearse:true}).then(player=>{
      if(disposed||owner!==current){player.dispose();return null;}
      current.player=player;player.placement?.(placementState);return player;
    }).catch(error=>{if(owner===current)owner=null;throw error;});
    return current.promise;
  }
  /** The sound of held keys, if the lane itself has another one.
   * @returns {Promise<import('../ts/nodal/surface').HoldReady | null>} */
  async function prepareHold(/** @type {string} */ lane,/** @type {string} */ id){
    if(!['wave','keyboard'].includes(lane)||!isNodal(id)||disposed||!config)return null;
    const instrument=find(id),ctx=config.getContext();
    if(!instrument||!ctx||ctx.state!=='running')return null;
    const previous=holdReady.get(lane);
    // Every pulse of a held key asks again: a failed preparation is repeated, but at most once a second.
    if(previous?.id===id&&previous.instrument===instrument&&previous.context===ctx&&previous.failedAtMs!=null&&performance.now()-previous.failedAtMs<1000)return null;
    if(previous?.id===id&&previous.instrument===instrument&&previous.context===ctx&&previous.failedAtMs==null&&(previous.player===owner?.player||previous.promise&&!previous.player))
      return previous.promise??previous;
    const stamp=(previous?.stamp??0)+1;
    if(previous?.pinned)/** @type {Xen.NodalPlayer} */ (previous.player).unpin?.(previous.instrument);
    /** @type {import('../ts/nodal/surface').HoldReady} */
    const entry={id,instrument,context:ctx,stamp,player:null,pinned:false,promise:null};
    holdReady.set(lane,entry);
    entry.promise=(async()=>{
      try{const player=await playerFor(ctx);if(!player||disposed||holdReady.get(lane)!==entry)return null;
        await player.prepare(instrument);
        if(disposed||holdReady.get(lane)!==entry||owner?.player!==player||ctx!==config.getContext())return null;
        if(player.pin?.(instrument)!==true)return null;
        entry.player=player;entry.pinned=true;entry.promise=null;
        const route=routeOwners.get(routeLane(lane))??config.prepareRoute?.(routeLane(lane),ctx);
        publishRoute(lane,route?.main??config.getOutput(ctx),route?.aux??[],ctx);
        return entry;
      }catch{return null;}
      finally{if(!entry.pinned){entry.promise=null;entry.failedAtMs=performance.now();}}
    })();
    return entry.promise;
  }
  function clearHoldPreparations(){for(const entry of holdReady.values())if(entry.pinned)/** @type {Xen.NodalPlayer} */ (entry.player).unpin?.(entry.instrument);holdReady.clear();}
  /** The lane gives up its instrument; sounding notes ring on. */
  function releaseSelection(/** @type {import('../ts/nodal/surface').LaneSlot} */ slot){
    const previous=slot?.ready;
    if(previous){previous.player.unpin?.(previous.instrument);slot.ready=null;}
    if(slot){slot.context=null;slot.family=null;slot.gridPrepared=null;}
    if(previous&&!disposed)warmWaveField(previous.context);
  }
  /** @returns {import('../ts/nodal/surface').SelectionStatus} */
  function selectionStatus(/** @type {string} */ lane){
    const slot=lanes.get(lane);
    return slot?{desired:slot.id,active:slot.ready?.id??null,phase:slot.phase??'idle',error:slot.error??null,
      contextReady:!!slot.ready&&slot.context===config?.getContext()&&owner?.player===slot.ready.player}
      :{desired:null,active:null,phase:'idle',error:null,contextReady:false};
  }
  /**
   * Chooses the sound of a lane. The old one plays on until the new one is ready.
   * @param {string} lane
   * @param {string} id not a Nodal instrument = the lane is not ours any more
   * @returns {Promise<import('../ts/nodal/surface').SelectedInstrument | null>} null = replaced by a later choice, or failed (`selectionStatus`)
   */
  async function select(lane,id){
    if(!['wave','particle','keyboard'].includes(lane))return null;
    let slot=lanes.get(lane);
    if(!slot){slot={id:null,stamp:0,context:null,pending:null,ready:null,phase:'idle',error:null};lanes.set(lane,slot);}
    if(!isNodal(id)){
      __XenNodalHoldPCM.stopAll();slot.id=id;slot.stamp++;slot.pending=null;slot.error=null;slot.phase='idle';releaseSelection(slot);return null;
    }
    const contextAtRequest=config?.getContext(),instrument=find(id);
    if(slot.id===id&&slot.ready?.id===id&&slot.ready.instrument===instrument&&slot.context===contextAtRequest&&owner?.player===slot.ready.player&&!slot.ready.player.snapshot?.().disposed&&(!slot.ready.player.isPrepared||slot.ready.player.isPrepared(instrument)))return slot.ready;
    if(slot.id===id&&slot.pending&&slot.pendingInstrument===instrument&&slot.pendingContext===contextAtRequest)return slot.pending;
    // A previous context cannot keep a playable pin in a newly created processor.
    if(slot.ready&&(slot.ready.context!==contextAtRequest||slot.ready.player.snapshot?.().disposed))releaseSelection(slot);
    slot.id=id;slot.pendingInstrument=instrument;slot.pendingContext=contextAtRequest;
    slot.phase='preparing';slot.error=null;const stamp=++slot.stamp;
    if(!instrument||!config){if(slot.ready?.id===id)releaseSelection(slot);slot.phase='error';slot.error='Nodal instrument unavailable';return null;}
    // Heavy compile + DSP costs are validated when the async player is ready.
    // An earlier menu render must not compile the instrument synchronously.
    const work=(async()=>{
      try{
        await config.ensureReady();
        if(disposed||slot.stamp!==stamp)return null;
        const context=config.getContext();if(!context||context.state!=='running'||context!==contextAtRequest)throw new Error('Audio context not ready');
        const player=await playerFor(context);
        if(!player||disposed||slot.stamp!==stamp||config.getContext()!==context)return null;
        await player.prepare(instrument);
        if(disposed||slot.id!==id||slot.stamp!==stamp||owner?.player!==player||config.getContext()!==context)return null;
        // Pin the new plan BEFORE relinquishing the old plan. A silent active
        // instrument is still selected and must never be evicted by previews.
        if(player.pin?.(instrument)!==true)throw new Error('Nodal prepared plan cannot be pinned');
        try{
          const route=routeOwners.get(routeLane(lane))??config.prepareRoute?.(routeLane(lane),context);
          publishRoute(lane,route?.main??config.getOutput(context),route?.aux??[],context);
        }catch(error){player.unpin?.(instrument);throw error;}
        const previous=slot.ready;
        slot.context=context;slot.ready={id,instrument,context,player,programKey:player.preparedProgramId?.(instrument)??model.semanticKey?.(instrument)??instrument};slot.family=null;slot.gridPrepared=null;
        slot.phase='ready';slot.error=null;
        if(previous)previous.player.unpin?.(previous.instrument);
        warmWaveField(context);
        return slot.ready;
      }catch(error){
        if(!disposed&&slot.stamp===stamp){slot.phase='error';slot.error=String(error.message??error);}
        return null;
      }
    })();
    slot.pending=work;
    try{return await work;}finally{if(slot.pending===work){slot.pending=null;slot.pendingInstrument=null;slot.pendingContext=null;}}
  }
  /**
   * Plays any instrument once, without selecting it.
   * @param {string} lane
   * @param {string} id
   * @param {import('../ts/nodal/surface').SurfacePreview} [options]
   * @param {AudioContext} [context]
   */
  async function preview(lane,id,options={},context){
    if(disposed||!config||!['wave','particle','keyboard'].includes(lane)||!isNodal(id)||!context||context.state!=='running'||config.getContext()!==context)return null;
    const instrument=find(id);if(!instrument)return null;
    // The player validates silence/cost after asynchronous preparation. A
    // preview must use that same worker boundary instead of compiling twice.
    const player=await playerFor(context);if(!player||disposed||owner?.player!==player)return null;
    await player.prepare(instrument);
    if(disposed||owner?.player!==player||config.getContext()!==context||typeof options.isCurrent==='function'&&!options.isCurrent())return null;
    const hz=/** @type {number} */ (options.frequency);
    if(!Number.isFinite(hz)||hz<5||hz>12000){if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-surface',lane,'invalid-frequency');return null;}
    const route=routeOwners.get(routeLane(lane))??config.prepareRoute?.(routeLane(lane),context);
    publishRoute(lane,route?.main??config.getOutput(context),route?.aux??[],context);
    return player.noteOn(instrument,{frequency:hz,velocity:.8,gain:Math.max(0,Math.min(1,options.gain??.18)),admissionLane:audioLane(lane),routeLane:routeLane(lane),mixLane:options.placementLane??lane,agentIndex:options.agentIndex,held:false,
      durationSec:Math.max(.02,Math.min(2,options.durationSec??.25)),seed:instrument.seed},context.currentTime+(context?.__xenNative ? 0.003 : 0.008));
  }
  /**
   * @param {string} lane
   * @param {string} id
   * @param {import('../ts/nodal/surface').SurfaceNote} options
   * @param {AudioContext} context
   * @returns {import('../ts/nodal/surface').SurfaceVoice | null}
   */
  function note(lane,id,options={},context){
    const slot=lanes.get(lane),hold=(options.nodalHoldKeyId||options.nodalExpressiveHoldOneShot===true)?holdReady.get(lane):null;
    const preparedHold=hold?.id===id&&hold.context===context&&hold.pinned?hold:null;
    const ready=slot?.ready?.id===id?slot.ready:preparedHold;
    if(disposed||!isNodal(id)||!ready||ready.id!==id||(!preparedHold&&(/** @type {import('../ts/nodal/surface').LaneSlot} */ (slot).id!==id||/** @type {import('../ts/nodal/surface').LaneSlot} */ (slot).phase!=='ready'))||ready.context!==context||context?.state!=='running'||owner?.player!==ready.player){
      if((options.nodalHoldKeyId||options.nodalExpressiveHoldOneShot===true)&&isNodal(id)&&!disposed)void prepareHold(lane,id);
      traceNodalNote(lane,id,options,ready,null,'pre-dispatch-rejected',!ready?'not-ready':'selection-context');if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-surface',lane,!ready?'not-ready':'selection-context',options.startSec,options.traceId);return null;
    }
    const now=context.currentTime;
    /* KEY-ATTACK-01: the first hit of a key is only dropped after a real freeze (250 ms); later Hold pulses keep 24 ms */const firstHit=!(Number.isFinite(options.nodalHoldStartAtMs)&&Number.isFinite(options.nodalHoldGestureEpochMs)&&/** @type {number} */ (options.nodalHoldStartAtMs)>/** @type {number} */ (options.nodalHoldGestureEpochMs)+.5);
    if(Number.isFinite(options.requestedAtMs)&&typeof performance!=='undefined'&&performance.now()-/** @type {number} */ (options.requestedAtMs)>(firstHit?250:24)){if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-surface',lane,'late-request',options.startSec,options.traceId);return null;}
    let clock=options.nodalHoldClock;
    const liveLead=context?.__xenNative ? 0.003 : 0.008;
    const hitLead=context?.__xenNative ? 0.0027 : 0.004;
    let start=Number.isFinite(options.startSec)?/** @type {number} */ (options.startSec):now+liveLead;
    if(clock&&Number.isFinite(clock.startSec)&&clock.intervalMs>=4){
      const period=clock.intervalMs/1000;
      const lag=now+hitLead-clock.startSec;
      /* KEY-ATTACK-01: a FIRST hit that arrived after its lead plays NOW and anchors the Hold grid here instead of
         skipping to the next Hold step (~1/24 bar later, where a short key tap would be killed before sounding). Later
         pulses keep strict grid snapping. */
      if(firstHit&&lag>0){
        start=now+hitLead;
        clock={...clock,startSec:start};
      }else{
        start=clock.startSec+Math.max(0,Math.ceil(lag/period-1e-9))*period;
      }
    }
    if(!Number.isFinite(start)||start<now-.008||start>now+2){if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-surface',lane,'invalid-start',start,options.traceId);return null;}
    const hz=/** @type {number} */ (options.frequency);if(!Number.isFinite(hz)||hz<5||hz>12000){if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-surface',lane,'invalid-frequency',start,options.traceId);return null;}
    const gain=Math.max(0,Math.min(1,Number.isFinite(options.gain)?/** @type {number} */ (options.gain):.5));
    // The control owner normally published this route during FX/selection changes.
    // Preserve rare event-specific destinations without touching the common graph.
    if(options.output){
      const route=routeOwners.get(routeLane(lane)),aux=options.auxTargets??emptyAux;
      if(!sameEventRoute(route,options.output,aux,context))
        publishRoute(lane,options.output,aux,context);
    }
    if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-surface',lane,'bound',start,options.traceId,{desired:id,active:ready.id});
    const holdKey=options.nodalHoldKeyId&&(lane==='keyboard'||lane==='wave')?lane+':'+options.nodalHoldKeyId:null;
    if(holdKey&&clock)holdClockControls.set(holdKey,{id,options:{...options,gain},signature:holdClockSignature(id,/** @type {number} */ (options.nodalHoldGestureEpochMs),clock,hz)});
    const resident=__XenNodalHoldPCM.play(lane,String(/** @type {import('../ts/nodal/surface').SelectedInstrument} */ (ready).programKey),ready.instrument,{...options,startSec:start,frequency:hz,gain},context);
    if(resident){traceNodalNote(lane,id,options,ready,resident,'nh01-resident');if(holdKey)retireFallbackHold(holdKey);return resident;}
    // Nodal PCM integration, limited to actually selected native Wave Starter presets.
    // No shadow instruments: source identity and revisions are owned by the existing library.
    // Keyboard Hold, particles, pitch/expression gestures and other dynamic voices stay DSP.
    const fixedDuration=Number.isFinite(options.durationSec)?Math.max(.02,Math.min(30,/** @type {number} */ (options.durationSec))):ready.instrument.articulation.durationSec;
    const pcmEligible=lane==='wave'&&options.held!==true&&!options.nodalHoldKeyId&&!options.nodalExpressiveHoldOneShot&&
      !options.pitchCurve&&!options.volumeCurve&&!options.forceLiveDSP&&
      Number.isFinite(fixedDuration)&&fixedDuration>=.02&&fixedDuration<=1.5&&
      Number.isSafeInteger(ready.instrument.seed)&&ready.instrument.seed>=0&&ready.instrument.seed<=2147483647;
    // Capture is passive and bounded. Failed or unsupported capture never prevents DSP notes.
    // Cache key is compiled semantic instrument identity + exact event parameters.
    // Even if DSP admission fails, a previously cold gesture must still
    // initiate exact-pitch preparation. Never tie readiness to an ACK.
    if(holdKey&&lane==='keyboard'){
      const playable=config.readKeyboardGridFrequencies?.();
      if(Array.isArray(playable)&&playable.length)/** @type {Xen.NodalPlayer} */ (ready.player).warmHoldPitches?.(
        ready.instrument,playable,{anchor:hz,velocity:.8,gain,seed:ready.instrument.seed});
    }
    const voice=/** @type {Xen.NodalPlayer} */ (ready.player).noteOn(ready.instrument,{frequency:hz,velocity:.8,gain,admissionLane:audioLane(lane),routeLane:routeLane(lane),mixLane:options.placementLane??lane,agentIndex:options.agentIndex,traceId:options.traceId,held:options.held===true||!!options.nodalHoldKeyId,firstHit,
      durationSec:fixedDuration,seed:ready.instrument.seed,
      pcmG2:pcmEligible,pcmG2Mode:'auto',pcmG3Capture:pcmEligible,
      nodalHoldKeyId:options.nodalHoldKeyId,nodalHoldGestureEpochMs:options.nodalHoldGestureEpochMs,nodalHoldIntervalMs:options.nodalHoldIntervalMs,nodalHoldClock:clock,
      nodalTimbreEnabled:options.nodalTimbreEnabled===true,nodalTimbreX:options.nodalTimbreX},start);
    traceNodalNote(lane,id,options,ready,voice,voice?'player-submitted':'player-rejected');if(voice){if(lane!=='particle'||options.held===true)liveVoices.set(voice.id,voice);if(options.held===true)heldVoices.set(voice.id,{lane,voice});if(holdKey)fallbackHoldVoices.set(holdKey,voice);}return voice;
  }
  // NODAL-X01: Each active keyboard/Enter Hold retains its own gesture/epoch.
  // No polyphony restart, no plan rebuild and no audio routing change.
  /** Phaser colour of all held keys of a lane; returns how many there are. */
  function setHoldX(/** @type {string} */ name,/** @type {number} */ u){
    if(!Number.isFinite(u))return 0;
    const lane=name==='klaviatur'?'keyboard':name==='wellenstart'?'wave':null;
    if(!lane)return 0;
    const x=Math.max(0,Math.min(1,u));let count=0;
    for(const [key,voice] of fallbackHoldVoices)if(key.startsWith(lane+':')&&voice?.setTimbreX?.(x))count++;
    return count;
  }
  /**
   * All a hold clock depends on. `note` keeps it with the clock, `syncHoldClock` compares it on every frame.
   * @param {string} id
   * @param {number} startedAtMs
   * @param {Pick<import('../ts/live/holdGesture').HoldClock, 'intervalMs' | 'pattern' | 'warp' | 'pitchSignature' | 'slotVolumes' | 'slotMicrotiming'>} clock
   * @param {number | undefined} hz
   */
  function holdClockSignature(id,startedAtMs,clock,hz){
    return JSON.stringify([id,startedAtMs,clock.intervalMs,clock.pattern.join(''),hz,clock.warp?.v??0,clock.pitchSignature??'',clock.slotVolumes??null,clock.slotMicrotiming??null]);
  }
  function stopHoldClocks(){for(const [key,voice]of fallbackHoldVoices)if(voice.isHoldClock){voice.noteOff();fallbackHoldVoices.delete(key);holdClockControls.delete(key);liveVoices.delete(voice.id);}}
  /**
   * Hands a changed rhythm to the clock of a held key. Called on every frame while the key is down.
   * @param {string} lane
   * @param {Xen.HoldGesture} gesture
   * @param {number[]} pattern
   * @param {string} id
   * @param {BaseAudioContext} ctx
   * @param {number} hz before octave and sector; not used, the clock keeps the pitch of its note
   * @param {import('../ts/live/holdGesture').HoldPitch | null} pitchState
   * @param {number[]} slotVolumes
   * @param {number[]} slotMicrotiming
   */
  function syncHoldClock(lane,gesture,pattern,id,ctx,hz,pitchState,slotVolumes,slotMicrotiming){
    const key=lane+':'+gesture.keyId,voice=fallbackHoldVoices.get(key);
    if(!voice?.isHoldClock)return;
    // Key-up/blur uses the existing release path. Sustain/preset changes retire
    // this clock so the existing non-clock gesture path can take ownership.
    if(gesture.hpm02Expressive||gesture.sustainExtendActive||gesture.sustainExtendLatched||!gesture.active){retireFallbackHold(key);return;}
    const slot=lanes.get(lane),hold=holdReady.get(lane),ready=slot?.ready?.id===id?slot.ready:hold?.id===id?hold:null;
    if(!ready||ready.context!==ctx){retireFallbackHold(key);return;}
    const control=holdClockControls.get(key);if(!control||control.id!==id){retireFallbackHold(key);return;}
    // PRECISION03: gesture Hz is BEFORE waveToneHz's octave/sector transform. Only
    // the normal note path owns resolved playback Hz (and live retargeting).
    // A rhythm update preserves that exact Hz, gain, lane and render identity.
    const warp=__XenLiveTempo.clockWarp(ctx.sampleRate);/* LIVE-TEMPO-01 */
    const signature=holdClockSignature(id,gesture.startedAtMs,{intervalMs:gesture.intervalMs,pattern,warp,pitchSignature:pitchState?.signature,slotVolumes,slotMicrotiming},control.options.frequency);
    if(control.signature===signature)return;
    note(lane,id,{...control.options,requestedAtMs:undefined,traceId:undefined,nodalHoldKeyId:gesture.keyId,nodalHoldGestureEpochMs:gesture.startedAtMs,
      nodalHoldIntervalMs:gesture.intervalMs,held:true,
      nodalHoldClock:{warp,startSec:ctx.currentTime+(gesture.startedAtMs-performance.now())/1000+.008,
        intervalMs:gesture.intervalMs,pattern,slotVolumes,slotMicrotiming,...(pitchState?{pitchRatios:pitchState.ratios,pitchSignature:pitchState.signature}: {})}},/** @type {AudioContext} */ (ctx));
  }
  /**
   * Prepares the pitches of the particles at the present cursor pitch; false = nothing prepared.
   * @param {Xen.LiveAgent[]} agents
   * @param {number} root
   * @param {AudioContext} context
   * @param {import('../ts/nodal/surface').FieldPrediction | null | undefined} prediction
   * @param {number} baseSpeed
   * @param {(direction: any) => number} sectorAngle
   */
  function warmParticleField(agents,root,context,prediction,baseSpeed,sectorAngle){
    const slot=lanes.get('particle'),ready=slot?.ready;
    if(disposed||!ready||ready.context!==context||owner?.player!==ready.player||!Array.isArray(agents)||!config.resolveParticleFrequency)return false;
    const count=Math.min(32,agents.length),previous=/** @type {import('../ts/nodal/surface').ParticleFamily} */ (slot.family);
    let same=previous?.ready===ready&&previous.root===root&&previous.ratios.length===count;
    if(same)for(let i=0;i<count;i++)if(previous.ratios[i]!==agents[i].ratio){same=false;break;}
    const newestRipple=prediction?.state?.ripples?.at(-1),newestSector=prediction?.state?.sectorPulses?.at(-1);
    if(same&&(!prediction||ready.player.hasPreparedFrequencies?.(ready.instrument,previous.frequencies)===true))return true;
    // Hint rate limits constrain preparation only. A changed real note always
    // uses its exact incoming Hz, even when no prediction could be prepared.
    const now=context.currentTime;
    if(previous?.ready===ready){
      if(!same&&now-previous.at<.04)return false;
      if(same&&newestRipple===previous.newestRipple&&newestSector===previous.newestSector&&now-previous.at<.12)return true;
    }
    const /** @type {number[]} */ ratios=[],/** @type {number[]} */ frequencies=[],/** @type {number[]} */ resolved=same?previous.resolved:[],/** @type {Map<Xen.LiveAgent, number>} */ byAgent=new Map();
    for(let i=0;i<count;i++){
      ratios.push(agents[i].ratio);
      if(!same)resolved[i]=config.resolveParticleFrequency(root,agents[i].ratio);
      byAgent.set(agents[i],resolved[i]);
    }
    const ordered=nodalImpactPreparationOrder(agents,prediction,baseSpeed,sectorAngle);
    for(let i=0;i<count;i++){const hz=/** @type {number} */ (byAgent.get(ordered[i]));if(Number.isFinite(hz)&&hz>=5&&hz<=12000)frequencies.push(hz);}
    if(!ready.player.prepareFrequencies?.(ready.instrument,frequencies,'particle'))return false;
    slot.family={ready,root,ratios,resolved,frequencies,newestRipple,newestSector,at:now};
    return true;
  }
  /** Grid first, then the pitches at the cursor. Called on every frame. */
  function warmWaveField(/** @type {AudioContext} */ context){
    warmGridField(context);
    const slot=lanes.get('wave'),ready=slot?.ready;
    if(disposed||!ready||ready.context!==context||owner?.player!==ready.player||!config.readWaveBaseFrequency||!config.resolveWaveFrequency)return false;
    // With an active complete raster, free cursor motion changes no playable
    // grid tone. Its exact four launch variants are already in the grid job.
    // A continuous/no-grid mode or an oversized raster keeps dynamic hints.
    const gridParams=config.readWaveGridParams?.();
    if(gridParams?.gridOn===true&&gridParams.lockCursorToGrid===true&&preparedGrid&&preparedGrid.total<=2048)return true;
    const root=config.readWaveBaseFrequency(),previous=slot.family;
    if(previous?.ready===ready&&previous.root===root)return true;
    const now=context.currentTime;if(previous?.ready===ready&&now-previous.at<.04)return false;
    // The cursor pitch has four known launch variants: normal/sector, each
    // with/without octave hold. Preparation emits no note or global ticket.
    const /** @type {number[]} */ frequencies=[];
    for(const octaveHeld of (typeof __XenHoldInterval!=='undefined'?[false,...__XenHoldInterval.variants()]:[false,true]))for(const isSector of [false,true]){
      const hz=config.resolveWaveFrequency(root,isSector,octaveHeld);
      if(Number.isFinite(hz)&&hz>=5&&hz<=12000)frequencies.push(hz);
    }
    if(!ready.player.prepareFrequencies?.(ready.instrument,frequencies,'wave'))return false;
    slot.family={ready,root,at:now};return true;
  }
  /** @returns {slot is import('../ts/nodal/surface').LaneSlot & { ready: import('../ts/nodal/surface').SelectedInstrument }} */
  function acceptsGrid(/** @type {import('../ts/nodal/surface').LaneSlot | undefined} */ slot,/** @type {AudioContext | undefined} */ context){return /** @type {boolean} */ (slot?.ready&&slot.ready.context===context&&owner?.player===slot.ready.player&&typeof slot.ready.player.prepareGridFrequencies==='function');}
  /** @returns {slot is import('../ts/nodal/surface').LaneSlot & { ready: import('../ts/nodal/surface').SelectedInstrument }} */
  function sameGridProgram(/** @type {import('../ts/nodal/surface').LaneSlot | undefined} */ slot,/** @type {import('../ts/nodal/surface').SelectedInstrument} */ ready,/** @type {AudioContext} */ context){return acceptsGrid(slot,context)&&slot.ready.programKey===ready.programKey;}
  function submitGrid(/** @type {import('../ts/nodal/surface').LaneSlot | undefined} */ slot,/** @type {AudioContext} */ context){
    if(!acceptsGrid(slot,context))return;
    const ready=slot.ready,wave=lanes.get('wave'),keys=lanes.get('keyboard'),particle=lanes.get('particle');
    const waveGrid=sameGridProgram(wave,ready,context)||sameGridProgram(keys,ready,context)?preparedGrid:null;
    const particleGrid=sameGridProgram(particle,ready,context)?preparedParticleGrid:null;
    if(slot.gridPrepared?.wave===waveGrid&&slot.gridPrepared?.particle===particleGrid)return;
    // One desired set per actual program, even if several slots or differently
    // named identical recipes share it. Wave gets its existing coverage first.
    const /** @type {Set<number>} */ unique=new Set(waveGrid?.frequencies??[]);
    if(particleGrid)for(const hz of particleGrid.frequencies)unique.add(hz);
    const frequencies=[...unique].slice(0,2048);
    if(!ready.player.prepareGridFrequencies(ready.instrument,frequencies))return;
    const revision={wave:waveGrid,particle:particleGrid,total:unique.size,requested:frequencies.length};
    if(sameGridProgram(wave,ready,context))wave.gridPrepared=revision;
    if(sameGridProgram(keys,ready,context))keys.gridPrepared=revision;
    if(sameGridProgram(particle,ready,context))particle.gridPrepared=revision;
  }
  function warmParticleGrid(/** @type {AudioContext} */ context){
    const slot=lanes.get('particle');
    if(!acceptsGrid(slot,context)||!config.readParticleGridAgents||!config.resolveParticleFrequency){preparedParticleGrid=null;return;}
    const agents=config.readParticleGridAgents();
    if(!Array.isArray(agents)){preparedParticleGrid=null;return;}
    const count=Math.min(32,agents.length),previous=/** @type {import('../ts/nodal/surface').ParticleGridPitches} */ (preparedParticleGrid);
    let sameRatios=previous?.ratios.length===count;
    if(sameRatios)for(let i=0;i<count;i++)if(!Object.is(previous.ratios[i],agents[i].ratio)){sameRatios=false;break;}
    if(sameRatios&&previous.grid===preparedGrid)return;
    const /** @type {number[]} */ ratios=[],/** @type {Set<number>} */ unique=new Set(),/** @type {Map<number, Float64Array>} */ projections=new Map();
    for(let i=0;i<count;i++)ratios.push(agents[i].ratio);
    // Use actual live agent ratios and the actual particle resolver. Particle
    // roots are cursor Hz, NOT the Wave launch's octave/sector playback Hz.
    for(const root of /** @type {import('../ts/nodal/surface').WaveGridPitches} */ (preparedGrid).roots){
      const old=previous?.projections?.get(root);
      const values=sameRatios&&old?old:new Float64Array(ratios.length);
      for(let i=0;i<ratios.length;i++){
        const ratio=ratios[i];if(!Number.isFinite(ratio)||ratio<=0)continue;
        if(values!==old){
          const index=previous?.ratioIndex?.get(ratio);
          values[i]=old&&index!==undefined?old[index]:config.resolveParticleFrequency(root,ratio);
        }
        const hz=values[i];if(Number.isFinite(hz)&&hz>=5&&hz<=12000)unique.add(hz);
      }
      projections.set(root,values);
    }
    preparedParticleGrid={grid:/** @type {import('../ts/nodal/surface').WaveGridPitches} */ (preparedGrid),ratios,ratioIndex:new Map(ratios.map((ratio,i)=>[ratio,i])),projections,frequencies:[...unique]};
  }
  function submitGridPrograms(/** @type {AudioContext} */ context){
    warmParticleGrid(context);
    submitGrid(lanes.get('wave'),context);submitGrid(lanes.get('keyboard'),context);submitGrid(lanes.get('particle'),context);
  }
  let /** @type {{ particle: number, wave: number, keyboard: number } | null} */ octaveState=null;
  function warmGridField(/** @type {AudioContext} */ context){
    const nextOctaves=config?.readSourceOctaves?.()??null;
    if(octaveState!==nextOctaves){octaveState=nextOctaves;preparedGrid=null;preparedParticleGrid=null;for(const slot of lanes.values()){slot.family=null;slot.gridPrepared=null;}}
    if(disposed||!config?.readWaveGridLines||!config.gridFrequencyToWaveBase||!config.resolveWaveFrequency)return false;
    if(!acceptsGrid(lanes.get('wave'),context)&&!acceptsGrid(lanes.get('keyboard'),context)&&!acceptsGrid(lanes.get('particle'),context)){preparedParticleGrid=null;return false;}
    const state=config.readWaveGridParams?.(),top=config.readWaveGridTopFrequency?.();
    // Production params are immutable; compare only the four grid inputs.
    // An unchanged frame does not rebuild even the source lists' cache keys.
    if(state&&preparedGrid&&preparedGrid.base===state.gridBase&&preparedGrid.tuning===state.gridTuning&&preparedGrid.mutes===state.manualGridMutedSteps&&preparedGrid.offsets===state.manualGridStepOffsets&&preparedGrid.top===top){
      submitGridPrograms(context);return true;
    }
    const lines=config.readWaveGridLines(),snap=config.readWaveGridFrequencies?.()??null,keyboard=config.readKeyboardGridFrequencies?.()??null;
    if(!Array.isArray(lines))return false;
    if(!preparedGrid||preparedGrid.lines!==lines||preparedGrid.snap!==snap||preparedGrid.keyboard!==keyboard||preparedGrid.top!==top){
      const /** @type {Set<number>} */ unique=new Set(),/** @type {Set<number>} */ roots=new Set(),/** @type {Map<number, import('../ts/nodal/surface').GridProjection>} */ projections=new Map();
      const previous=preparedGrid&&preparedGrid.top===top?preparedGrid.projections:null;
      // Keyboard's canonical list uses its own rounding and anchor rules.
      // Union both owners' actual values instead of approximating one list.
      const sources=lines.filter(line=>!line.manualMuted&&!line.modeMuted).map(line=>line.freq);
      if(Array.isArray(snap))sources.push(...snap);
      if(Array.isArray(keyboard))sources.push(...keyboard);
      for(const frequency of new Set(sources)){
        if(!Number.isFinite(frequency))continue;
        let projection=previous?.get(frequency);
        if(!projection){
          const base=config.gridFrequencyToWaveBase(frequency),/** @type {number[]} */ variants=[];
          for(const sourceLane of (nextOctaves&&nextOctaves.keyboard!==nextOctaves.wave?['wave','keyboard']:['wave']))for(const octaveHeld of (typeof __XenHoldInterval!=='undefined'?[false,...__XenHoldInterval.variants()]:[false,true]))for(const isSector of [false,true]){
            const hz=config.resolveWaveFrequency(base,isSector,octaveHeld,sourceLane);
            if(Number.isFinite(hz)&&hz>=5&&hz<=12000)variants.push(hz);
          }
          projection={base,variants};
        }
        projections.set(frequency,projection);
        const base=projection.base;
        if(Number.isFinite(base)&&base>0)roots.add(base);
        for(const hz of projection.variants)unique.add(hz);
      }
      preparedGrid={lines,snap,keyboard,top,projections,frequencies:[...unique],roots:[...roots],total:unique.size};
    }
    preparedGrid.base=state?.gridBase;preparedGrid.tuning=state?.gridTuning;preparedGrid.mutes=state?.manualGridMutedSteps;preparedGrid.offsets=state?.manualGridStepOffsets;
    submitGridPrograms(context);return true;
  }
  function dispose(){
    __XenNodalHoldPCM.stopAll();
    if(observingDefinitions){window.removeEventListener('xensonar:song-instrument-definitions-changed',definitionsChanged);observingDefinitions=false;}
    disposed=true;draftJobs.clear();clearHoldPreparations();releaseLive();owner?.player?.dispose();owner=null;
    for(const slot of lanes.values()){slot.stamp++;slot.id=null;releaseSelection(slot);}
    lanes.clear();heldVoices.clear();liveVoices.clear();routeOwners.clear();preparedGrid=null;preparedParticleGrid=null;fallbackHoldVoices.clear();holdClockControls.clear();
  }
  function releaseHeld(){for(const {voice}of heldVoices.values())voice.noteOff();heldVoices.clear();}
  function releaseParticles(){
    const count=owner?.player?.stopLane?.('particle')??0;
    for(const [id,held]of heldVoices)if(held.lane==='particle'){heldVoices.delete(id);liveVoices.delete(id);}
    return count;
  }
  function releaseLive(){
    fallbackHoldVoices.clear();holdClockControls.clear();
    // Cut each owned handle at most once. Invalidation precedes callbacks,
    // and the Worklet retains its own physical lifetime until acknowledgement.
    try{for(const voice of liveVoices.values())__xenCutOwnedVoice(voice);}
    finally{liveVoices.clear();heldVoices.clear();}
  }
  return Object.freeze({draft,saved,prepareHold,setHoldX,refreshPitch:()=>{const ctx=config?.getContext?.();if(ctx)warmWaveField(ctx)},placement:(/** @type {Readonly<Record<string, number>>} */ state)=>{placementState=state??{};owner?.player?.placement?.(placementState)},configure,publishRoute,select,note,preview,selectionStatus,traceControl,traceSnapshot,recipeForLane:(/** @type {string} */ lane)=>{const slot=lanes.get(lane);if(!slot||!isNodal(slot.id))return null;const instrument=slot.ready?.instrument??find(slot.id);return instrument?{id:slot.id,instrument:model.normalize(instrument)}:null;},debugRecipeFlow:(/** @type {string} */ lane)=>{
    // Read-only, on-demand source-of-truth inspection. No PCM render, timer,
    // acoustic processing or mutation of the instrument library.
    const slot=lanes.get(lane),hold=holdReady.get(lane),selected=slot?.id?find(slot.id):null;
    const describe=(/** @type {string | null | undefined} */ id,/** @type {Xen.NodalInstrument | null | undefined} */ instrument,/** @type {unknown} */ programKey)=>{
      if(!instrument)return null;
      const n=model.normalize(instrument);
      return {id:id??null,name:n.name,schemaVersion:n.schemaVersion,kernelVersion:n.kernelVersion,
        material:n.material??null,nodeCount:n.nodes.length,acousticKey:model.semanticKey(n),
        programToken:programKey==null?null:String(programKey)};
    };
    const requested=describe(slot?.id,selected,null);
    const prepared=describe(slot?.ready?.id,slot?.ready?.instrument,slot?.ready?.programKey);
    const holdPrepared=describe(hold?.id,hold?.instrument,null);
    return {lane,desiredId:slot?.id??null,phase:slot?.phase??'idle',error:slot?.error??null,
      requested,prepared,holdPrepared,
      requestedMatchesPrepared:requested&&prepared?requested.acousticKey===prepared.acousticKey:null,
      requestedMatchesHoldPrepared:requested&&holdPrepared?requested.acousticKey===holdPrepared.acousticKey:null,
      preparedProgramReady:!!slot?.ready&&slot?.context===config?.getContext()&&owner?.player===slot.ready.player,
      holdProgramReady:!!hold?.pinned&&hold?.context===config?.getContext()&&owner?.player===hold.player,
      fallbackHeldVoices:[...fallbackHoldVoices.keys()].filter(key=>key.startsWith(lane+':')).length};
  },pcmDiagnostics:()=>({cache:owner?.player?.pcmG2Status?.()??null,capture:owner?.player?.pcmG3Status?.()??null}),options,warmParticleField,warmWaveField,releaseHeld,releaseParticles,releaseLive,releaseFallbackHold,muteFallbackHold,syncHoldClock,stopHoldClocks,endFallbackHoldGesture,dispose,snapshot:()=>{
    const status=owner?.player?.snapshot();if(!status)return null;
    const /** @type {Set<import('../ts/nodal/surface').GridSubmission>} */ programs=new Set();for(const slot of lanes.values())if(acceptsGrid(slot,owner?.context)&&slot.gridPrepared)programs.add(slot.gridPrepared);
    return {...status,gridCoverage:preparedGrid?{total:preparedGrid.total,requested:Math.min(2048,preparedGrid.total),limited:preparedGrid.total>2048}:null,
      particleGridCoverage:preparedParticleGrid?{roots:preparedParticleGrid.grid.roots.length,ratios:preparedParticleGrid.ratios.length,total:preparedParticleGrid.frequencies.length}:null,
      gridPrograms:[...programs].map(p=>({wave:!!p.wave,particle:!!p.particle,total:p.total,requested:p.requested,limited:p.total>p.requested}))};
  }});
}
