/**
 * First check of a new note: the limits of this player, then the tickets of `acquire`.
 * @param {{ maxVoices: number, maxCost: number, acquire(cost: number, lane?: string): import('../ts/nodal/player').VoiceTicket | null }} limits
 */
function createNodalAdmissionGate({maxVoices,maxCost,acquire}) {
  let /** @type {'dsp-budget' | 'global-ticket' | null} */ reason=null;
  return {
    get reason(){return reason;},
    /**
     * null = refused, `reason` says why.
     * @param {number} activeVoices
     * @param {number} activeCost
     * @param {number} cost
     * @param {string} [lane]
     * @returns {import('../ts/nodal/nodal').NodalAdmissionTicket | null}
     */
    tryAcquire(activeVoices,activeCost,cost,lane){
      reason=null;
      const budgetRejected=!Number.isFinite(cost)||cost<=0||!Number.isFinite(activeVoices)||activeVoices<0||!Number.isFinite(activeCost)||activeCost<0||activeVoices>=maxVoices||activeCost+cost>maxCost+1e-9;
      const nc=globalThis.__XenNodalContracts,cu=globalThis.__XenTs_units;
      if(nc&&cu){
        const cv=nc.validateNodalAdmissionRequest({activeVoices,maxVoices,activeCost,maxCost,cost});
        cu.recordBoundaryShadow('nodal.admission',cv.ok===!budgetRejected?{ok:true}:{ok:false,reason:'drift:'+(cv.reason||'ok')+' vs '+(budgetRejected?'rejected':'allowed')});
      }
      if(budgetRejected){reason='dsp-budget';return null;}
      const ticket=acquire(cost,lane);
      if(!ticket){reason='global-ticket';return null;}
      let released=false;
      return {reduce:(/** @type {number} */ next)=>!released&&ticket.reduce?.(next),release(){if(!released){released=true;ticket.release();}}};
    }
  };
}

// Cold diagnostics only: describe the prepared renderer, never estimate CPU %
// or change admission from an abstract operation count.
function nodalPreparedWorkload(/** @type {Xen.NodalPlan} */ plan,/** @type {number} */ sampleRate){
  const weave=plan.emiliaWeave,hx=weave?.hxSource,v2=plan.kernelVersion==='coupled-modal-v2';
  const nonlinear=plan.nonlinearNodes?.length??0,nodes=plan.nodes.length;
  return {kernel:weave?(hx?'emilia-hx-weave':'emilia-weave'):plan.emiliaMaterial?'emilia-material':plan.kernelVersion,
    nodes,modalStates:weave||plan.emiliaMaterial?null:nodes*3,
    oversampling:weave?(hx?4:2):plan.emiliaMaterial?2:v2?1:nonlinear?2:1,
    hxOperators:hx?.operators?.length??0,iterativeNonlinearNodes:weave||plan.emiliaMaterial||v2?0:nonlinear,
    physicalVoicesPerNote:1,sampleRate,attackCost:plan.cost,tailCost:plan.tailCost??plan.cost,
    costUnit:'admission units, not CPU time'};
}
let nodalRehearsalSerial=0;
/**
 * What a prepared sound plays unheard before its first real note: every kind of note and control the Live Room sends. The browser
 * translates the kernel into fast code only after it has run for a while, and starts over when something happens in it for the first
 * time; without this the first notes of a concert took up to 12 ms per block of 2.7 ms. One entry is one step of 90 ms; times count
 * from its beginning.
 * @param {string} planId
 * @param {number} hz reference pitch
 * @returns {import('../ts/nodal/playerMessages').ToProcessor[][]}
 */
function nodalRehearsalSteps(planId,hz){
  const /** @type {any[][]} */ steps=Array.from({length:32},()=>[]);
  const note=(/** @type {number} */ step,/** @type {number} */ i,/** @type {any} */ options,/** @type {any} */ extra={})=>steps[step].push({type:'note',id:'rehearsal-'+i,planId,startSec:.0007*i,lane:i%3===1?'particle':'wave',routeLane:['wave','particle','keyboard'][i%3],
    mixLane:['wave','particle','keyboard'][i%3],agentIndex:i%3===1?i:null,options:{frequency:hz*2**((i*5%13)/12),velocity:.8,gain:.5,durationSec:.25,held:false,...options},...extra});
  const clock=(/** @type {any} */ more)=>({startSec:0,intervalMs:85,pattern:[1,0,1,1],...more});
  note(0,1,{});note(0,2,{});note(2,3,{});
  // Each voice has functions of its own: whatever only one of them has done is new for the next.
  for(const i of [1,2,3])steps[2].push({type:'frequency',id:'rehearsal-'+i,frequency:hz*1.5});
  note(4,4,{held:true},{holdEpoch:1});
  steps[5].push({type:'placement',state:{wave:-.5,particle:.4,keyboard:.2}});
  note(5,5,{volumeCurve:[1,.4,0,.6],pitchCurve:[0,3,-2,0]});
  // Struck again, and once more while the first fade still runs.
  for(const late of [.004,.0075])steps[6].push({type:'hold-retrigger',id:'rehearsal-4',startSec:late,holdEpoch:1,pcmHoldId:null,options:{frequency:hz,velocity:.8,gain:.5,durationSec:.25,held:true}});
  steps[8].push({type:'release',id:'rehearsal-4',holdEpoch:1});
  note(8,6,{held:true,nodalTimbreEnabled:true,nodalTimbreX:.9},{holdEpoch:2,holdClock:clock({pitchRatios:[1,1.5,1,1.2],slotVolumes:[1,1,.5,1]}),firstHit:true});
  steps[9].push({type:'nodal-hold-x',id:'rehearsal-6',holdEpoch:2,x:.1});steps[10].push({type:'placement',state:{}});
  steps[11].push({type:'nodal-hold-x',id:'rehearsal-6',holdEpoch:2,x:.5});
  steps[13].push({type:'release',id:'rehearsal-6',holdEpoch:2});
  // A tempo glide: the clock follows a map instead of a fixed step.
  note(13,7,{held:true},{holdEpoch:3,holdClock:clock({slotMicrotiming:[0,.1,0,-.1],warp:{v:1,key:120,base:120,rate:48000,segs:[{t0:0,b0:0,f:120,k:0,t1:1,b1:2,to:120}]}})});
  note(14,8,{attackSec:.03,releaseSec:.05,seed:4711,gain:1,velocity:1});
  steps[16].push({type:'cut',id:'rehearsal-7'});
  note(16,9,{held:true},{holdEpoch:4});note(17,10,{held:true},{holdEpoch:4});
  for(const i of [9,10])steps[18].push({type:'frequency',id:'rehearsal-'+i,frequency:hz*.75});
  steps[20].push({type:'release',id:'rehearsal-9',holdEpoch:4});
  steps[19].push({type:'release',id:'rehearsal-10',holdEpoch:4});
  note(19,11,{});
  // Stored sound: a note that is recorded while it plays, then one from the store, then a held key that changes from live to stored.
  const stored=(/** @type {number} */ x)=>Float32Array.from({length:14400},(_,i)=>x*Math.sin(i*.03)*(1-i/14400));
  steps[21].push({type:'pcm-g3-arm',token:1,planId,left:stored(0),right:stored(0)});
  note(21,12,{durationSec:.05},{pcmG3CaptureToken:1});
  steps[22].push({type:'pcm-g2-install',pcmId:1,planId,left:stored(.3),right:stored(.2)},
    {type:'pcm-hold-install',pcmId:2,planId,hostValidated:true,left:stored(.3),right:stored(.2),renderIdentity:{frequency:hz,velocity:.8,gain:.5,seed:913}});
  const key={frequency:hz,velocity:.8,gain:.5,durationSec:.25,held:true,seed:913};
  // Two held keys change to the stored sound while their clocks run.
  note(22,13,{},{pcmG2Id:1});for(const i of [14,19])note(22,i,{...key,nodalTimbreEnabled:true,nodalTimbreX:.3},{holdEpoch:5,holdClock:clock({pitchRatios:[1,1.25,1,1.5]})});
  for(const i of [14,19])steps[24].push({type:'hold-clock-update',id:'rehearsal-'+i,holdEpoch:5,holdClock:clock({pitchRatios:[1,1.5,1,1.2]}),options:key,pcmHoldId:2});
  steps[26].push({type:'hold-clock-update',id:'rehearsal-14',holdEpoch:5,holdClock:clock({intervalMs:60,slotVolumes:[1,.6,1,.4]}),options:key,pcmHoldId:2});
  note(24,15,{...key,nodalTimbreEnabled:true,nodalTimbreX:.8},{holdEpoch:6,holdClock:clock({}),pcmHoldId:2});
  // A held key without a clock: each repeat is a message, live or stored, at another pitch and volume.
  note(24,16,key,{holdEpoch:7});note(25,17,{...key,nodalHoldIntervalMs:60},{holdEpoch:8,pcmHoldId:2});
  for(const step of [25,26])steps[step].push({type:'hold-retrigger',id:'rehearsal-16',startSec:.003,holdEpoch:7,pcmHoldId:2,options:{...key,nodalHoldIntervalMs:60}});
  for(const [i,epoch] of [[14,5],[19,5],[15,6],[16,7],[17,8]])steps[28].push({type:'release',id:'rehearsal-'+i,holdEpoch:epoch});
  // A tap so short that the key is up before the first sound.
  note(28,18,{held:true},{holdEpoch:9,holdClock:clock({}),firstHit:true});steps[28].push({type:'release',id:'rehearsal-18',holdEpoch:9});
  // Long tails would leave no voice for the later steps.
  for(const step of [8,16,21])steps[step].unshift({type:'stop'});
  return steps;
}
/**
 * @param {{ model: typeof __XenNodalModel, kernelFactory: typeof createNodalSynthesisKernel }} parts
 * @returns {import('../ts/nodal/player').NodalLive}
 */
function createNodalLiveRuntime({model, kernelFactory}) {
  /** Per AudioContext: the loaded module, and the ledger its players share. */
  const /** @type {WeakMap<BaseAudioContext, Promise<unknown>>} */ modules = new WeakMap(), /** @type {WeakMap<BaseAudioContext, import('../ts/nodal/player').CapacityLedger>} */ capacities=new WeakMap(), /** @type {Set<() => Promise<any>>} */ readers=new Set();let playerSequence=0;
  /** @type {import('../ts/nodal/player').NodalLive['createPlayer']} */
  async function createPlayer(context, destination, admission, policy = {}) {
    if (!context || context.state === 'closed' || !context.audioWorklet || !destination || typeof admission?.acquire !== 'function') throw new Error('Nodal audio adapter unavailable');
    let load = modules.get(context);
    if (!load) {
      const source = '(' + nodalWorkletProcessorFactory.toString() + ')(' + kernelFactory.toString() + ',registerProcessor,AudioWorkletProcessor,sampleRate,()=>currentFrame,'+xenHoldClockSource()+');';
      // Share the established file:/HTTP loader instead of maintaining a copy.
      load = jF(context, source, 'Nodal instrument');
      modules.set(context, load); load.catch(() => modules.delete(context));
    }
    await load;
    const outputCount=policy.separateLanes?(policy.separateKeyboard?3:2):1;
    const node = new AudioWorkletNode(context, 'xensonar-nodal-instrument-v1', {numberOfInputs: 0, numberOfOutputs:outputCount, outputChannelCount:Array(outputCount).fill(2),processorOptions:{maxCost:policy.maxCost??8,maxVoices:policy.maxVoices??8,tailCostScale:policy.tailCostScale??1,separateLanes:!!policy.separateLanes,separateKeyboard:!!policy.separateKeyboard}});
    globalThis.__XenC20C?.attachNodal(context,node); // TEST-ONLY observer
    const laneRoutes=policy.separateLanes?Array.from({length:outputCount},()=>/** @type {Set<AudioNode>} */ (new Set())):null;
    if(!laneRoutes)node.connect(destination);
    const control=policy.prepareOnControl?kernelFactory():null;
    const maxCost=policy.maxCost??8,maxVoices=policy.maxVoices??8;
    let /** @type {import('../ts/nodal/player').CapacityLedger | null | undefined} */ capacity=null,/** @type {import('../ts/nodal/player').CapacityOwner | null} */ capacityOwner=null,capacityRejected=false;
    if(policy.sharedCapacity){capacity=capacities.get(context);if(!capacity){capacity=createNodalCapacityLedger();capacities.set(context,capacity);}capacityOwner=capacity.register(policy.priority);}
    const admissionGate=createNodalAdmissionGate({maxVoices,maxCost,acquire:(cost,lane)=>{
      capacityRejected=false;
      const local=capacityOwner?.acquire(cost);if(capacityOwner&&!local){capacityRejected=true;return null;}
      let ticket;try{ticket=admission.acquire(cost,lane);}catch(error){local?.release();throw error;}
      if(!ticket){local?.release();return null;}
      return {reduce:next=>local?.reduce(next),release(){local?.release();ticket.release();}};
    }});
    const /** @type {Map<string, import('../ts/nodal/player').PreparedPlan>} */ /* by plan.key */ plans = new Map(), /** @type {Map<string, import('../ts/nodal/player').PendingPlan>} */ /* by plan id */ pending = new Map(), /** @type {Map<string, import('../ts/nodal/player').ActiveNote>} */ /* by voice id */ active = new Map(),
      /** @type {WeakMap<Xen.NodalInstrument, import('../ts/nodal/player').PreparedPlan>} */ preparedReferences = new WeakMap(), /** @type {Map<string, import('../ts/nodal/player').PendingStart>} */ pendingStarts = new Map(), /** @type {Map<import('../ts/nodal/player').PreparedPlan, number>} */ pins = new Map(), /** @type {Map<string, Promise<import('../ts/nodal/player').PreparedPlan>>} */ /* by plan.key */ preparing = new Map(); let sequence = 0, disposed = false, activeCost = 0;
    const pocEnabled=true; // G1 UI test page, no URL flag or console required
    let /** @type {{ id: number, planId: string, spec: string, frames: number, rate: number } | null} */ pcmPoc=null,pocSequence=0,/** @type {import('../ts/nodal/player').PendingInstall | null} */ pocPending=null,/** @type {Worker | null} */ pocWorker=null;
    // Attacks of held keys. Two queues, each with the keys of its jobs: played tones first, then neighbours (hints).
    const /** @type {Map<string, import('../ts/nodal/player').HoldPcmEntry>} */ holdPcmEntries=new Map(),/** @type {import('../ts/nodal/player').HoldPcmJob[]} */ holdPcmQueue=[],/** @type {Set<string>} */ holdPcmWaiting=new Set(),
      /** @type {import('../ts/nodal/player').HoldPcmJob[]} */ holdPcmHints=[],/** @type {Set<string>} */ holdPcmHintWaiting=new Set();
    let /** @type {string | null} */ holdPcmHintPlanId=null;
    let holdPcmBytes=0,holdPcmSerial=0,/** @type {Worker | null} */ holdPcmWorker=null,/** @type {string | null} */ holdPcmWorkerUrl=null,/** @type {import('../ts/nodal/player').HoldPcmBusy | null} */ holdPcmBusy=null;
    const holdPcmStats={requests:0,prepared:0,errors:0,evicted:0,hits:0,clockUpdatesSent:0,clockUpdatesSuppressed:0};
    /**
     * The attack this held note could be played with; null = this note must be computed live.
     * @param {import('../ts/nodal/player').PreparedPlan} prepared
     * @param {Xen.NodalInstrument} instrument
     * @param {import('../ts/nodal/player').NoteRequest} options
     * @param {number} frequency
     * @param {number} velocity
     * @param {number} gain
     * @returns {import('../ts/nodal/player').HoldPcmJob | null}
     */
    function holdPcmCandidate(prepared,instrument,options,frequency,velocity,gain){
      if(!options.nodalHoldKeyId||options.held!==true||!['coupled-modal-v1','coupled-modal-v2'].includes(prepared.plan.kernelVersion)||
        options.volumeCurve||options.pitchCurve||options.attackSec!=null||options.releaseSec!=null||
        options.forceLiveDSP||!Number.isSafeInteger(options.seed??instrument.seed)||
        !Number.isFinite(options.nodalHoldIntervalMs)||/** @type {number} */ (options.nodalHoldIntervalMs)<15||
        /** @type {number} */ (options.nodalHoldIntervalMs)>1200)return null;
      const seed=options.seed??instrument.seed,durationSec=options.durationSec??instrument.articulation.durationSec;
      if(!Number.isFinite(durationSec)||durationSec<.02||durationSec>30)return null;
      return {key:JSON.stringify([prepared.id,context.sampleRate,frequency,velocity,gain,seed,durationSec,'held-attack-v1']),
        planId:prepared.id,planKey:prepared.plan.key,plan:prepared.plan,frequency,velocity,gain,seed,durationSec};
    }
    /** Throws out unused attacks, the longest unused first; false = all are playing. */
    function holdPcmMakeRoom(/** @type {number} */ bytes){
      while(holdPcmEntries.size>=24||holdPcmBytes+bytes>12000000){
        const victim=[...holdPcmEntries.values()].filter(e=>e.uses===0).sort((a,b)=>a.touched-b.touched)[0];
        if(!victim)return false;
        holdPcmEntries.delete(victim.key);holdPcmBytes-=victim.bytes;holdPcmStats.evicted++;
        node.port.postMessage({type:'pcm-hold-remove',pcmId:victim.id});
      }return true;
    }
    /** @returns {import('../ts/nodal/player').SpawnedWorker} */
    function spawnPreviewWorker(/** @type {string} */ name){
      if(typeof globalThis.__XenWorker?.spawnNodalKernel==='function'){
        return globalThis.__XenWorker.spawnNodalKernel(nodalPreviewWorkerEntry,[kernelFactory],{name});
      }
      const code='('+nodalPreviewWorkerEntry.toString()+')('+kernelFactory.toString()+');';
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
      return {worker:new Worker(url,{name}),url};
    }
    function holdPcmNext(){
      if(disposed||holdPcmBusy||context.state!=='running')return;
      // Live gestures always outrank speculative grid preparations. The same
      // original Nodal worker remains the sole producer of PCM templates.
      const job=holdPcmQueue.pop()??(active.size===0?holdPcmHints.pop():null);if(!job)return;
      holdPcmWaiting.delete(job.key);holdPcmHintWaiting.delete(job.key);
      if(plans.get(job.planKey)?.id!==job.planId||holdPcmEntries.has(job.key)){
        setTimeout(holdPcmNext,0);return;
      }
      if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function')return;
      try{
        if(!holdPcmWorker){
          const spawned=spawnPreviewWorker('xensonar-nodal-hold-attack');
          holdPcmWorkerUrl=spawned.url;
          holdPcmWorker=spawned.worker;
        }
        const worker=holdPcmWorker;
        let completed=false;
        const done=(/** @type {Error | null} */ error,/** @type {import('../ts/nodal/preparation').RenderedByWorker} */ data)=>{
          if(completed||job.abandoned)return;completed=true;clearTimeout(timer);holdPcmBusy=null;
          if(error){holdPcmStats.errors++;
            if(holdPcmWorker){holdPcmWorker.terminate();holdPcmWorker=null;}
            if(holdPcmWorkerUrl){URL.revokeObjectURL(holdPcmWorkerUrl);holdPcmWorkerUrl=null;}
            setTimeout(holdPcmNext,0);return;}
          if(disposed||plans.get(job.planKey)?.id!==job.planId){setTimeout(holdPcmNext,0);return;}
          const a=data.left??data.pcm,b=data.right??null;
          const frames=Math.min(a?.length||0,Math.round(context.sampleRate*1.6));
          if(!(a instanceof Float32Array)||frames<128||
            (b!=null&&(!(b instanceof Float32Array)||b.length!==a.length))){
            holdPcmStats.errors++;setTimeout(holdPcmNext,0);return;
          }
          const left=a.slice(0,frames),right=b?b.slice(0,frames):null;
          let audible=false;
          for(let i=0;i<frames;i++){
            if(!Number.isFinite(left[i])||(right&&!Number.isFinite(right[i]))){
              holdPcmStats.errors++;setTimeout(holdPcmNext,0);return;
            }
            if(Math.abs(left[i])>1e-7||right&&Math.abs(right[i])>1e-7)audible=true;
          }
          const bytes=left.byteLength+(right?.byteLength||0);
          if(!audible||!holdPcmMakeRoom(bytes)){holdPcmStats.errors++;setTimeout(holdPcmNext,0);return;}
          const id=++holdPcmSerial;
          const installTimer=setTimeout(()=>{if(holdPcmBusy?.installId===id){
            holdPcmBusy=null;holdPcmStats.errors++;node.port.postMessage({type:'pcm-hold-remove',pcmId:id});holdPcmWorker?.terminate();holdPcmWorker=null;
            if(holdPcmWorkerUrl)URL.revokeObjectURL(holdPcmWorkerUrl);holdPcmWorkerUrl=null;
            setTimeout(holdPcmNext,0);
          }},2000);
          holdPcmBusy={installId:id,timer:installTimer,job,bytes};
          try{node.port.postMessage({type:'pcm-hold-install',pcmId:id,planId:job.planId,hostValidated:true,renderIdentity:{frequency:job.frequency,velocity:job.velocity,gain:job.gain,seed:job.seed,durationSec:job.durationSec,held:true},left,right},
            right?[left.buffer,right.buffer]:[left.buffer]);}
          catch{clearTimeout(installTimer);holdPcmBusy=null;holdPcmStats.errors++;setTimeout(holdPcmNext,0);}
        };
        const timer=setTimeout(()=>done(new Error('PCM render timeout')),18000);
        holdPcmBusy={job,renderTimer:timer};
        worker.onmessage=(/** @type {MessageEvent<import('../ts/nodal/preparation').RenderAnswer>} */ {data})=>data?.type==='rendered'?done(null,data):done(new Error(data?.message||'PCM render error'));
        worker.onerror=(/** @type {Xen.FieldInput} */ event)=>{event.preventDefault?.();done(new Error('PCM worker error'));};
        worker.postMessage({plan:job.plan,options:{frequency:job.frequency,velocity:job.velocity,gain:job.gain,
          seed:job.seed,durationSec:job.durationSec,held:true},holdAttackFrames:Math.ceil(context.sampleRate*1.25),sampleRate:context.sampleRate});
      }catch{holdPcmBusy=null;holdPcmStats.errors++;setTimeout(holdPcmNext,0);}
    }
    function holdPcmRequest(/** @type {import('../ts/nodal/player').HoldPcmJob | null} */ job,/** @type {'live' | 'hint'} */ priority='live'){
      if(!job||disposed||holdPcmEntries.has(job.key)||holdPcmBusy?.job?.key===job.key)return;
      if(priority==='hint'){
        job.priority='hint';
        if(holdPcmWaiting.has(job.key)||holdPcmHintWaiting.has(job.key))return;
        if(holdPcmHints.length>=16){const stale=/** @type {import('../ts/nodal/player').HoldPcmJob} */ (holdPcmHints.shift());holdPcmHintWaiting.delete(stale.key);}
        holdPcmHints.push(job);holdPcmHintWaiting.add(job.key);
      }else{
        if(holdPcmWaiting.has(job.key))return;
        // A played tone promotes an existing background hint instead of
        // creating two renders of the same original-Nodal acoustic identity.
        if(holdPcmHintWaiting.has(job.key)){
          holdPcmHintWaiting.delete(job.key);
          const i=holdPcmHints.findIndex(x=>x.key===job.key);if(i>=0)holdPcmHints.splice(i,1);
        }
        if(holdPcmQueue.length>=10){const stale=/** @type {import('../ts/nodal/player').HoldPcmJob} */ (holdPcmQueue.shift());holdPcmWaiting.delete(stale.key);}
        holdPcmQueue.push(job);holdPcmWaiting.add(job.key);
      }
      holdPcmStats.requests++;setTimeout(holdPcmNext,0);
    }
    // C2-2A: Prepare *exact* note frequencies from the already authoritative
    // keyboard tuning/grid, never invent 12-EDO semitones or transpose PCM.
    // No additional scheduler, synthesizer or AudioWorklet owner is introduced.
    /** A key was pressed: interrupts the rendering of a hint, unless it is exactly this tone. */
    function prioritizeHoldAttack(/** @type {import('../ts/nodal/player').HoldPcmJob | null} */ candidate){
      const state=holdPcmBusy,job=state?.job;
      if(!job||job.priority!=='hint')return;
      if(candidate?.key===job.key){job.priority='live';return;}
      job.abandoned=true;
      if(state.renderTimer!=null)clearTimeout(state.renderTimer);
      if(state.timer!=null)clearTimeout(state.timer);
      if(state.installId!=null)node.port.postMessage({type:'pcm-hold-remove',pcmId:state.installId});
      holdPcmBusy=null;holdPcmWorker?.terminate();holdPcmWorker=null;
      if(holdPcmWorkerUrl)URL.revokeObjectURL(holdPcmWorkerUrl);holdPcmWorkerUrl=null;
      // Requeue only the descriptor, never old partial PCM or an audible note.
      holdPcmRequest({...job,abandoned:false},'hint');
    }
    /**
     * @param {Xen.NodalInstrument} instrument
     * @param {number[]} frequencies
     * @param {{ anchor?: number, velocity?: number, gain?: number, seed?: number }} [tone] `anchor` = pitch the player is at
     */
    function warmHoldPitches(instrument,frequencies,{anchor,velocity=.8,gain=.5,seed=instrument?.seed}={}){
      const record=preparedReferences.get(instrument);
      if(disposed||!record?.ready||plans.get(record.plan.key)!==record||
         !Array.isArray(frequencies)||frequencies.length>2048||
         !Number.isFinite(anchor)||/** @type {number} */ (anchor)<5||/** @type {number} */ (anchor)>12000||
         !Number.isFinite(gain)||gain<0||gain>1||
         !Number.isFinite(velocity)||velocity<0||velocity>1||
         !Number.isSafeInteger(seed)||seed<0||seed>4294967295)return 0;
      // The keyboard changes a SOUND OWNER here; stop preparing old speculative
      // notes so a newly selected instrument never waits for an obsolete render.
      // Existing live-note preparations and audible tails are not cancelled.
      if(holdPcmHintPlanId!==record.id){
        holdPcmHintPlanId=record.id;
        for(const stale of holdPcmHints)holdPcmHintWaiting.delete(stale.key);
        holdPcmHints.length=0;
        const stale=holdPcmBusy;
        if(stale?.job?.priority==='hint'&&stale.job.planId!==record.id){
          stale.job.abandoned=true;
          if(stale.renderTimer!=null)clearTimeout(stale.renderTimer);
          if(stale.timer!=null)clearTimeout(stale.timer);
          if(stale.installId!=null)try{node.port.postMessage({type:'pcm-hold-remove',pcmId:stale.installId});}catch{}
          holdPcmBusy=null;
          try{holdPcmWorker?.terminate();}catch{}
          holdPcmWorker=null;
          if(holdPcmWorkerUrl){try{URL.revokeObjectURL(holdPcmWorkerUrl);}catch{}holdPcmWorkerUrl=null;}
        }
      }
      const unique=[...new Set(frequencies.filter(hz=>Number.isFinite(hz)&&hz>=5&&hz<=12000))];
      unique.sort((a,b)=>Math.abs(Math.log2(a/ /** @type {number} */ (anchor)))-Math.abs(Math.log2(b/ /** @type {number} */ (anchor))));
      const nearest=unique.slice(0,16);let eligible=0;
      // Worklet-ready exact frequency first; queue pops from the end.
      for(let i=nearest.length-1;i>=0;i--){
        const hz=nearest[i],candidate=holdPcmCandidate(record,instrument,
          {nodalHoldKeyId:'__grid_hint',held:true,nodalHoldIntervalMs:85,seed},hz,velocity,gain);
        if(candidate){holdPcmRequest(candidate,'hint');eligible++;}
      }
      return eligible;
    }
    // Whole short notes.
    const /** @type {Map<string, import('../ts/nodal/player').StoredNote>} */ g2Entries=new Map(),g2CacheMaxBytes=2097152,g2MaxEntries=6;
    let g2CacheBytes=0,g2Sequence=0,/** @type {import('../ts/nodal/player').PendingInstall | null} */ g2Pending=null,/** @type {Worker | null} */ g2Worker=null,/** @type {string | null} */ g2WorkerUrl=null,/** @type {ReturnType<typeof setTimeout> | null} */ g2Delay=null,g2Generation=0,/** @type {(() => void) | null} */ g2Cancel=null,g2Cancelled=0;
    let g2Hits=0,g2Misses=0,g2Fallbacks=0,g2Bypasses=0,g2Renders=0,g2Failures=0,g2Evictions=0;
    const /** @type {string[]} */ g2Problems=[];
    let g3Serial=0,/** @type {import('../ts/nodal/player').PendingCapture | null} */ g3Pending=null,g3Captured=0,g3Failures=0,g3LastFrames=0,/** @type {number | null} */ g3LastSampleRate=null;
    const /** @type {string[]} */ g3Problems=[];
    function pcmG3Status(){return {captured:g3Captured,pending:!!g3Pending,failures:g3Failures,
      lastFrames:g3LastFrames,lastSampleRate:g3LastSampleRate,source:'live-nodal-worklet-pre-pan-pre-fx'};}
    function g3RecordError(/** @type {unknown} */ reason){g3Failures++;g3Problems.push(String(reason));if(g3Problems.length>8)g3Problems.shift();}
    function g3CancelPending(){if(!g3Pending)return;const p=g3Pending;g3Pending=null;
      clearTimeout(p.timer);try{node.port.postMessage({type:'pcm-g3-disarm',token:p.token});}catch{}}
    /** The processor has recorded a note: store it for the next one that is the same. */
    function g3InstallCaptured(/** @type {import('../ts/nodal/playerMessages').CapturedNote} */ data){
      const capture=g3Pending;
      if(!capture||capture.token!==data.token)return;
      g3CancelPending();
      if(disposed||g2Pending||g2Worker||data.planId!==capture.planId||data.sampleRate!==context.sampleRate||
         plans.get(capture.planKey)?.id!==capture.planId||g2Entries.has(capture.key)||
         !Number.isSafeInteger(data.frames)||data.frames<128||data.frames>context.sampleRate*1.5||
         !(data.left instanceof Float32Array)||!(data.right instanceof Float32Array)||
         data.frames>data.left.length||data.left.length!==data.right.length){
        g3RecordError('Capture invalid, stale or already cached');return;
      }
      const n=data.frames,rawL=data.left,rawR=data.right;
      // Trim on the host (never in AudioWorklet.process) and validate every sample.
      const left=rawL.slice(0,n),right=rawR.slice(0,n);
      let audible=false;
      for(let i=0;i<n;i++){
        if(!Number.isFinite(left[i])||!Number.isFinite(right[i])){g3RecordError('Nonfinite capture');return;}
        if(Math.abs(left[i])>0.000001||Math.abs(right[i])>0.000001)audible=true;
      }
      if(!audible){g3RecordError('Capture is silent');return;}
      const bytes=left.byteLength+right.byteLength;
      if(bytes>g2CacheMaxBytes||!g2MakeRoom(bytes)){g3RecordError('No PCM budget; DSP unaffected');return;}
      const id=++g2Sequence,generation=g2Generation;
      let /** @type {any} */ resolve,/** @type {any} */ reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});
      const timer=setTimeout(()=>{if(g2Pending?.id===id){g2Pending=null;reject(new Error('G3 install ACK timeout'));}},2000);
      g2Pending={id,timer,resolve,reject};
      try{node.port.postMessage({type:'pcm-g2-install',pcmId:id,planId:capture.planId,left,right},[left.buffer,right.buffer]);}
      catch(error){clearTimeout(timer);g2Pending=null;reject(error);}
      promise.then(()=>{
        if(disposed||g2Generation!==generation||plans.get(capture.planKey)?.id!==capture.planId){
          node.port.postMessage({type:'pcm-g2-remove',pcmId:id});return;
        }
        g2Entries.set(capture.key,{id,key:capture.key,planId:capture.planId,frequency:capture.frequency,
          frames:n,bytes,uses:0,touched:Date.now(),origin:'live-dsp-capture'});
        g2CacheBytes+=bytes;g3Captured++;g3LastFrames=n;g3LastSampleRate=data.sampleRate;
      }).catch(e=>g3RecordError(e?.message||e));
    }
    /** Everything that decides how a note sounds, as one string: two notes with the same one may share a recording. */
    function pocSpec(/** @type {Xen.NodalInstrument} */ instrument,/** @type {import('../ts/nodal/player').NoteRequest} */ options={}){
      return JSON.stringify([options.frequency??instrument.referenceHz,options.velocity??.7,
        options.gain??.7,options.durationSec??instrument.articulation.durationSec,
        options.seed??instrument.seed,options.attackSec??null,options.releaseSec??null]);
    }
    /** A note of fixed length that nothing changes while it plays. */
    function pocExactFixed(/** @type {import('../ts/nodal/player').NoteRequest} */ options){return options.held!==true&&!options.volumeCurve&&!options.pitchCurve&&
      options.attackSec==null&&options.releaseSec==null;}
    function g2Eligible(/** @type {import('../ts/nodal/player').NoteRequest} */ options){
      return pocExactFixed(options)&&options.pcmG2===true&&
        Number.isFinite(options.frequency)&&/** @type {number} */ (options.frequency)>=5&&/** @type {number} */ (options.frequency)<=12000&&
        Number.isFinite(options.velocity)&&/** @type {number} */ (options.velocity)>=0&&/** @type {number} */ (options.velocity)<=1&&
        Number.isFinite(options.gain)&&/** @type {number} */ (options.gain)>=0&&/** @type {number} */ (options.gain)<=1&&
        Number.isFinite(options.durationSec)&&/** @type {number} */ (options.durationSec)>=.02&&/** @type {number} */ (options.durationSec)<=1.5&&
        Number.isSafeInteger(options.seed)&&/** @type {number} */ (options.seed)>=0&&/** @type {number} */ (options.seed)<=2147483647&&
        ['auto','dsp','pcm',undefined].includes(options.pcmG2Mode);
    }
    function g2CacheKey(/** @type {import('../ts/nodal/player').PreparedPlan} */ prepared,/** @type {Xen.NodalInstrument} */ instrument,/** @type {import('../ts/nodal/player').NoteRequest} */ options){
      return JSON.stringify([prepared.plan.key,prepared.id,context.sampleRate,pocSpec(instrument,options)]);
    }
    function pcmG2Available(/** @type {Xen.NodalInstrument} */ instrument,/** @type {import('../ts/nodal/player').NoteRequest} */ options){
      if(disposed||!g2Eligible(options))return false;
      const prepared=preparedReferences.get(instrument);
      if(!prepared?.ready||plans.get(prepared.plan.key)!==prepared)return false;
      return g2Entries.has(g2CacheKey(prepared,instrument,options));
    }
    function pcmG2Status(){
      return {enabled:!disposed,entries:g2Entries.size,bytes:g2CacheBytes,
        budgetBytes:g2CacheMaxBytes,maxEntries:g2MaxEntries,rendering:!!g2Worker,
        hits:g2Hits,misses:g2Misses,fallBackDsp:g2Fallbacks,bypasses:g2Bypasses,renders:g2Renders,
        failures:g2Failures,cancelled:g2Cancelled,evictions:g2Evictions,
        items:[...g2Entries.values()].map(e=>({id:e.id,frequency:e.frequency,frames:e.frames,bytes:e.bytes,active:e.uses}))};
    }
    function g2RemoveEntry(/** @type {import('../ts/nodal/player').StoredNote} */ entry){
      if(entry.uses>0)return false; // Never evict a currently sounding reader.
      if(!g2Entries.delete(entry.key))return false;
      g2CacheBytes-=entry.bytes;g2Evictions++;
      node.port.postMessage({type:'pcm-g2-remove',pcmId:entry.id});
      return true;
    }
    function g2MakeRoom(/** @type {number} */ bytes){
      while(g2Entries.size>=g2MaxEntries||g2CacheBytes+bytes>g2CacheMaxBytes){
        const victim=[...g2Entries.values()].filter(e=>e.uses===0).sort((a,b)=>a.touched-b.touched)[0];
        if(!victim)return false;
        g2RemoveEntry(victim);
      }
      return true;
    }
    function pcmG2Clear(){
      if(g3Pending)g3CancelPending();
      if(disposed||[...g2Entries.values()].some(e=>e.uses>0)||g2Worker||g2Pending)return false;
      if(g2Delay!==null){clearTimeout(g2Delay);g2Delay=null;}
      g2Entries.clear();g2CacheBytes=0;g2Generation++;
      node.port.postMessage({type:'pcm-g2-clear'});return true;
    }
    /** Renders a note in the worker and stores it, while nothing plays. */
    function startG2Render(/** @type {import('../ts/nodal/player').StoredNoteJob} */ candidate){
      if(disposed||context.state!=='running'||active.size>0||g2Worker||pocWorker||
         !candidate||plans.get(candidate.planKey)?.id!==candidate.planId||g2Entries.has(candidate.key))return;
      if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function')return;
      const generation=g2Generation;
      let /** @type {Worker | undefined} */ worker,/** @type {string | undefined} */ url;
      try{
        const spawned=spawnPreviewWorker('xensonar-nodal-g2-pcm-cache');
        url=spawned.url;
        worker=spawned.worker;
        g2Worker=worker;g2WorkerUrl=url;
        let done=false;
        const finish=(/** @type {Error | 'cancelled' | null} */ error,/** @type {import('../ts/nodal/preparation').RenderedByWorker} */ result)=>{
          if(done)return;done=true;clearTimeout(timer);
          if(g2Worker===worker)g2Worker=null;
          if(g2Cancel===cancelThis)g2Cancel=null;
          /** @type {Worker} */ (worker).terminate();URL.revokeObjectURL(/** @type {string} */ (url));if(g2WorkerUrl===url)g2WorkerUrl=null;
          if(error==='cancelled'){g2Cancelled++;return;}
          if(error){g2Failures++;g2Problems.push(String(error.message||error));if(g2Problems.length>10)g2Problems.shift();return;}
          if(disposed||generation!==g2Generation||context.state!=='running'||
             plans.get(candidate.planKey)?.id!==candidate.planId||g2Entries.has(candidate.key))return;
          const left=result.left??result.pcm,right=result.right??null;
          if(result.sampleRate!==context.sampleRate||!(left instanceof Float32Array)||
            left.length<1||left.length>context.sampleRate*6||
            (right!=null&&(!(right instanceof Float32Array)||right.length!==left.length))){
            g2Failures++;g2Problems.push('Invalid G2 PCM');return;
          }
          for(let i=0;i<left.length;i++)if(!Number.isFinite(left[i])||
            (right!=null&&!Number.isFinite(right[i]))){g2Failures++;g2Problems.push('Nonfinite G2 PCM');return;}
          const frames=left.length,bytes=left.byteLength+(right?.byteLength??0);
          if(bytes>g2CacheMaxBytes||!g2MakeRoom(bytes)){
            g2Failures++;g2Problems.push('PCM budget in use; keeping Live DSP');return;
          }
          const id=++g2Sequence;
          let /** @type {any} */ resolve,/** @type {any} */ reject;
          const promise=new Promise((r,j)=>{resolve=r;reject=j});
          const ackTimer=setTimeout(()=>{
            if(g2Pending?.id===id){g2Pending=null;reject(new Error('G2 Worklet ACK timeout'));}
          },2000);
          g2Pending={id,resolve,reject,timer:ackTimer};
          try{node.port.postMessage({type:'pcm-g2-install',pcmId:id,planId:candidate.planId,left,right},
            right?[left.buffer,right.buffer]:[left.buffer]);}
          catch(e){clearTimeout(ackTimer);g2Pending=null;reject(e);}
          promise.then(()=>{
            if(disposed||generation!==g2Generation||plans.get(candidate.planKey)?.id!==candidate.planId){
              node.port.postMessage({type:'pcm-g2-remove',pcmId:id});return;
            }
            const /** @type {import('../ts/nodal/player').StoredNote} */ entry={id,key:candidate.key,planId:candidate.planId,
              frequency:candidate.frequency,frames,bytes,uses:0,touched:Date.now()};
            g2Entries.set(candidate.key,entry);g2CacheBytes+=bytes;g2Renders++;
          }).catch(e=>{g2Failures++;g2Problems.push(String(e.message||e));});
        };
        const timer=setTimeout(()=>finish(new Error('G2 worker timeout')),14000);
        const cancelThis=()=>finish('cancelled');g2Cancel=cancelThis;
        worker.onerror=(/** @type {Xen.FieldInput} */ e)=>{e.preventDefault?.();finish(new Error('G2 worker failed'));};
        worker.onmessage=(/** @type {MessageEvent<import('../ts/nodal/preparation').RenderAnswer>} */ {data})=>data?.type==='rendered'?finish(null,data):finish(new Error(data?.message||'G2 render failed'));
        worker.postMessage({plan:candidate.plan,options:candidate.options,sampleRate:context.sampleRate});
      }catch(e){
        if(worker){worker.terminate();if(g2Worker===worker)g2Worker=null;g2Cancel=null;}
        if(url){URL.revokeObjectURL(url);if(g2WorkerUrl===url)g2WorkerUrl=null;}
        g2Failures++;g2Problems.push(String(e.message||e));
      }
    }
    function scheduleG2(/** @type {import('../ts/nodal/player').StoredNoteJob} */ candidate){
      if(disposed||!candidate||g2Worker||g2Pending||g2Entries.has(candidate.key)||g2Delay!==null)return;
      // G2: prepare a note AFTER its live voice ends. Never synthesize twice
      // while the note sounds. Global idle-prewarm remains a separate G4 gate.
      g2Delay=setTimeout(()=>{g2Delay=null;startG2Render(candidate);},100);
    }

    let diagnosticSequence=0,/** @type {{ promise: Promise<any>, resolve(answer: unknown): void, timer: ReturnType<typeof setTimeout> } | null} */ diagnosticPending=null;
    const counters={submitted:0,accepted:0,ended:0,rejected:0},/** @type {Record<string, number>} */ rejectReasons=Object.create(null);
    // NODAL-ROUTE-WITNESS02: diagnostic only, on main thread. Retain weak
    // identity of actual WebAudio destinations; no Worklet/PCM/clock changes.
    const routeWitness={requests:0,noops:0,changes:0,disconnects:0,connects:0,
      disconnectErrors:0,mainChanges:0,auxOnlyChanges:0,byLane:/** @type {Record<string, { changes: number, connects: number, disconnects: number }>} */ ({})};
    const routeWitnessIds=new WeakMap();let routeWitnessNextId=0;
    function routeWitnessId(/** @type {AudioNode} */ target){if(!target)return null;let id=routeWitnessIds.get(target);
      if(!id){id=++routeWitnessNextId;routeWitnessIds.set(target,id);}return id;}

    const diagnosticId='nodal-'+(++playerSequence);
    function requestDiagnostics(){
      if(disposed)return Promise.resolve({status:'disposed'});
      if(diagnosticPending)return diagnosticPending.promise;
      let /** @type {any} */ resolve;const /** @type {Promise<any>} */ promise=new Promise(r=>resolve=r),requestId=++diagnosticSequence;
      const timer=setTimeout(()=>{diagnosticPending=null;resolve({status:'timeout',host:snapshot()});},750);
      diagnosticPending={promise,resolve,timer};
      try{node.port.postMessage({type:'diagnostic',requestId});}catch{clearTimeout(timer);diagnosticPending=null;resolve({status:'unavailable',host:snapshot()});}
      return promise;
    }
    readers.add(requestDiagnostics);
    const unregisterDiagnostic=typeof b6==='function'?b6(diagnosticId,requestDiagnostics):null;
    // Browser live surfaces: the eigenmodes, spectral banks and initial
    // coefficients are generated off the main/audio threads. Fake/legacy Node
    // harnesses without Web Workers retain the previous control path.
    const background = policy.prepareOnControl && typeof Worker === 'function' && typeof createNodalPreparationCoordinator === 'function'
      ? createNodalPreparationCoordinator({modelFactory:createNodalInstrumentModel,kernelFactory}) : null;
    // One scheduled installation step across all pending banks per host tick.
    const /** @type {string[]} */ stageQueue=[],/** @type {Set<string>} */ staged=new Set();let /** @type {ReturnType<typeof setTimeout> | null} */ stageTimer=null;
    function flushStage(){
      stageTimer=null;if(disposed)return;
      const id=stageQueue.shift();if(id!=null){staged.delete(id);if(pending.has(id))node.port.postMessage({type:'stage',id});}
      if(stageQueue.length)stageTimer=setTimeout(flushStage,12);
    }
    function requestStage(/** @type {string} */ id){
      if(disposed||!pending.has(id)||staged.has(id))return;
      staged.add(id);stageQueue.push(id);
      if(stageTimer===null)stageTimer=setTimeout(flushStage,12);
    }
    /**
     * @param {string} id
     * @param {unknown} [error] missing = the note was accepted
     */
    function confirmStart(id, error) {
      const entry = pendingStarts.get(id); if (!entry) return;
      pendingStarts.delete(id); clearTimeout(entry.timer);
      if (error) entry.reject(error); else entry.resolve();
    }
    /** The voice is over: gives back its tickets. */
    function release(/** @type {string} */ id) { const record = active.get(id); if (!record) return;
      if(record.holdPcmEntry){record.holdPcmEntry.uses=Math.max(0,record.holdPcmEntry.uses-1);record.holdPcmEntry=null;}
      for(const [key,v]of holdHandles)if(v.id===id)holdHandles.delete(key); active.delete(id); activeCost = active.size ? Math.max(0,activeCost-record.cost) : 0;if(!disposed&&active.size===0&&holdPcmHints.length)setTimeout(holdPcmNext,0); record.ticket.release();admission.onEnded?.(id); }
    function failAll() {
      for (const id of Array.from(active.keys())) release(id);
      for (const id of Array.from(pendingStarts.keys())) confirmStart(id, new Error('Nodal processor unavailable'));
      for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(new Error('Nodal processor unavailable')); } pending.clear();
    }
    node.onprocessorerror = () => { dispose(); admission.onError?.(new Error('Nodal audio processor failed. Please restart playback.')); };
    /** @param {MessageEvent<import('../ts/nodal/playerMessages').FromProcessor>} message */
    node.port.onmessage = ({data}) => {
      if(data.type==='pcm-hold-ready'||data.type==='pcm-hold-error'){
        const p=holdPcmBusy;
        if(p?.installId===data.pcmId){clearTimeout(p.timer);holdPcmBusy=null;
          if(data.type==='pcm-hold-ready'&&!disposed&&plans.get(p.job.planKey)?.id===p.job.planId){
            holdPcmEntries.set(p.job.key,{id:data.pcmId,...p.job,bytes:/** @type {number} */ (p.bytes),uses:0,touched:Date.now()});
            holdPcmBytes+=/** @type {number} */ (p.bytes);holdPcmStats.prepared++;
          }else{holdPcmStats.errors++;if(data.type==='pcm-hold-ready')node.port.postMessage({type:'pcm-hold-remove',pcmId:data.pcmId});}
          setTimeout(holdPcmNext,0);
        }return;
      }
      if(data.type==='pcm-g3-captured'){g3InstallCaptured(data);return;}
      if(data.type==='pcm-g3-failed'){
        if(g3Pending?.token===data.token){g3CancelPending();g3RecordError(data.reason||'Worklet capture rejected');}return;
      }
      if(data.type==='pcm-g2-ready'||data.type==='pcm-g2-error'){
        if(g2Pending?.id===data.pcmId){const p=g2Pending;g2Pending=null;clearTimeout(p.timer);
          if(data.type==='pcm-g2-ready')p.resolve();else p.reject(new Error(data.message||'G2 rejected'));}
        return;
      }
      if(data.type==='pcm-poc-ready'||data.type==='pcm-poc-error'){
        if(pocPending?.id===data.pcmId){
          const p=pocPending;pocPending=null;clearTimeout(p.timer);
          if(data.type==='pcm-poc-ready')p.resolve();
          else p.reject(new Error(data.message??'PCM template rejected'));
        }return;
      }
      if(data.type==='diagnostic'){if(diagnosticPending&&data.requestId===diagnosticSequence){const entry=diagnosticPending;diagnosticPending=null;clearTimeout(entry.timer);entry.resolve({status:'received',id:diagnosticId,host:snapshot(),consumer:data.snapshot});}return;}
      if (data.type === 'stage-needed') {requestStage(data.id);} else if (data.type === 'ready') { const entry = pending.get(data.id); if (entry) { clearTimeout(entry.timer); pending.delete(data.id); entry.resolve(); } }
      // 'started' is the existing receipt acknowledgement, which can precede
      // a scheduled note. Trace it as accepted, never as measured audio output.
      else if (data.type === 'started') { counters.accepted++;const record=active.get(data.id);
        if(record&&globalThis.__XenNodalPcmCostLab?.stats){const stats=globalThis.__XenNodalPcmCostLab.stats;
          if(record.pcmCostMode==='pcm-aware'){stats.pcmAwareAdmitted++;stats.pcmUnitsSaved+=record.pcmAdmissionSavings;}
          else if(record.g2Chosen)stats.pcmLegacyAdmitted++;else stats.dspAdmitted++;}
        if(record?.g2Hit)g2Hits++;if(record?.g2Missed){g2Misses++;g2Fallbacks++;}if(record?.g2Bypassed)g2Bypasses++;
        if(record?.traceId&&typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('worklet',record.lane,'accepted',record.startSec,record.traceId,{voiceId:data.id,programId:record.planId});confirmStart(data.id); }
      else if(data.type==='cost'){const record=active.get(data.id);if(record&&Number.isFinite(data.cost)&&data.cost>0&&data.cost<=record.cost){record.ticket.reduce(data.cost);activeCost+=data.cost-record.cost;record.cost=data.cost;}}
      else if(data.type==='ended'){counters.ended++;const record=active.get(data.id);if(record?.traceId&&typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('worklet',record.lane,'ended',void 0,record.traceId,{voiceId:data.id,programId:record.planId});confirmStart(data.id);
        const completed=record?.g2Candidate??null;
        if(record?.g2Entry)record.g2Entry.uses=Math.max(0,record.g2Entry.uses-1);
        release(data.id);
        if(completed&&!/** @type {import('../ts/nodal/player').ActiveNote} */ (record).cutRequested)scheduleG2(completed);
      }
      else if (data.type === 'rejected' || data.type === 'error') {
        if(data.type==='rejected'){counters.rejected++;const reason='worklet:'+(data.reason??'unknown');rejectReasons[reason]=(rejectReasons[reason]??0)+1;}
        const record=active.get(/** @type {string} */ (data.id));
        if(record&&globalThis.__XenNodalPcmCostLab?.stats)globalThis.__XenNodalPcmCostLab.stats.workletRejected++;
        if(record?.traceId&&typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('worklet',record.lane,data.type+':'+(data.reason??data.message??'unknown'),record.startSec,record.traceId,{voiceId:data.id,programId:record.planId});
        const error = new Error('Nodal: ' + (data.message ?? data.reason ?? 'Worklet rejected note'));
        error.reason = data.reason; confirmStart(/** @type {string} */ (data.id), error);
        if(record?.g2Entry)record.g2Entry.uses=Math.max(0,record.g2Entry.uses-1);
        if (data.type === 'error' && !pending.has(/** @type {string} */ (data.id))) admission.onError?.(error);
        release(/** @type {string} */ (data.id));
        const entry = pending.get(/** @type {string} */ (data.id)); if (entry) { clearTimeout(entry.timer); pending.delete(/** @type {string} */ (data.id)); plans.delete(entry.key); entry.reject(new Error(data.message ?? data.reason ?? 'Nodal plan rejected')); }
      }
    };
    // A second, silent processor plays each new sound once (nodalRehearsalSteps, __XenRehearsal). It shares the compiled code and the
    // installed plan with the real one, but no voice, ticket, route or measurement.
    let /** @type {AudioWorkletNode | null} */ stage=null,/** @type {GainNode | null} */ silence=null;
    function rehearse(/** @type {string} */ share,/** @type {number} */ hz){
      if(typeof __XenRehearsal==='undefined')return;
      let installed=false;
      void __XenRehearsal.run(context,async calm=>{
        if(disposed)return true;
        if(!stage){
          stage=new AudioWorkletNode(context,'xensonar-nodal-instrument-v1',{numberOfInputs:0,numberOfOutputs:3,outputChannelCount:[2,2,2],processorOptions:{maxCost:1e3,maxVoices:8,tailCostScale:policy.tailCostScale,separateLanes:true,separateKeyboard:true}});
          silence=context.createGain();silence.gain.value=0;silence.connect(context.destination);
          for(let lane=0;lane<3;lane++)stage.connect(silence,lane);
        }
        const port=stage.port;
        if(!installed){
          installed=await new Promise(resolve=>{
            const timer=setTimeout(()=>resolve(false),3000);
            port.onmessage=({data})=>{
              if(data.type==='stage-needed')port.postMessage({type:'stage',id:share});
              else if(data.type==='ready'||data.type==='error'){clearTimeout(timer);port.onmessage=null;resolve(data.type==='ready');}
            };
            port.postMessage({type:'plan',id:share,like:share,paced:true});
          });
          if(!installed)return true; // Nothing to play from: the real notes do not depend on it.
        }
        const steps=nodalRehearsalSteps(share,hz);let played=0;
        for(;played<steps.length&&!disposed&&calm();played++){
          const now=context.currentTime+.006;
          for(const message of /** @type {any[]} */ (steps[played]))port.postMessage({...message,...(message.startSec==null?{}:{startSec:message.startSec+now}),...(message.holdClock?{holdClock:{...message.holdClock,startSec:now}}:{})});
          await __XenRehearsal.wait(90);
        }
        const complete=disposed||played===steps.length;
        if(!disposed){port.postMessage({type:'stop'});if(complete)port.postMessage({type:'forget',id:share});}
        return complete;
      });
    }
    async function prepare(/** @type {Xen.NodalInstrument} */ instrument) {
      if (disposed) throw new Error('Nodal player disposed');
      if (!Object.isFrozen(instrument)) throw new Error('Prepare a normalized immutable Nodal instrument');
      const key = model.semanticKey(instrument);
      if (plans.has(key)) {preparedReferences.set(instrument,/** @type {import('../ts/nodal/player').PreparedPlan} */ (plans.get(key)));return /** @type {import('../ts/nodal/player').PreparedPlan} */ (plans.get(key)).promise;}
      // The same timbre can be selected by Wave and Particle concurrently.
      // A single background job owns its compile and later Worklet install.
      if (preparing.has(key)) {
        const record=/** @type {import('../ts/nodal/player').PreparedPlan} */ (await preparing.get(key));preparedReferences.set(instrument,record);return record;
      }
      const work=(async()=>{
        let /** @type {Xen.NodalPlan} */ compiled,/** @type {import('../ts/nodal/preparation').PitchPacket | null | undefined} */ prepared,/** @type {number | undefined} */ workerPlanId;
        if(background){
          // Shared envelope interpretation is currently owned by the Melodic
          // editor. The bounded curve resolution stays on the host; acoustic
          // plan, tables and prepared coefficients run only in the worker.
          const contours=typeof resolveNodalArticulationFields==='function'
            ?resolveNodalArticulationFields(instrument.articulation)
            :{volumeCurve:null,pitchCurve:null};
          if(typeof resolveNodalArticulationFields!=='function' && (instrument.articulation.volumeEnvelope||instrument.articulation.pitchEnvelope))throw new Error('Shared envelope resolver unavailable');
          const result=await background.prepare(instrument,context.sampleRate,contours);
          compiled=result.plan;prepared=result.prepared;workerPlanId=result.workerPlanId;
        }else{
          // Compatibility only: runtimes without a Web Worker use P2A's
          // pre-onset control preparation. No synchronous fallback is
          // attempted after a worker fails in a supported browser.
          compiled=model.compile(instrument);
          prepared=control?.preparePacket(compiled,[compiled.referenceHz??220],context.sampleRate,true);
        }
        if(disposed)throw new Error('Nodal player disposed');
        const cost=typeof policy.costForPlan==='function'?policy.costForPlan(compiled,context.sampleRate):compiled.cost;
        if(compiled.silent||!Number.isFinite(cost)||cost<compiled.cost||cost>maxCost)throw new Error('Nodal plan exceeds live budget');
        if(plans.size>=16){
          const removable=Array.from(plans.entries()).find(([,record])=>record.ready&&!pins.get(record)&&!Array.from(active.values()).some(v=>v.planId===record.id));
          if(!removable)throw new Error('Nodal live plan bank full');
          removable[1].gridPreparation?.dispose();if(removable[1].frequencyState?.timer!=null)clearTimeout(removable[1].frequencyState.timer);plans.delete(removable[0]);pins.delete(removable[1]);background?.forget?.(removable[1].workerPlanId);node.port.postMessage({type:'forget',id:removable[1].id});
        }
        const tailCost=typeof policy.tailCostForPlan==='function'?policy.tailCostForPlan(compiled,context.sampleRate):undefined;
        if(tailCost!=null&&(!Number.isFinite(tailCost)||tailCost<=0||tailCost>cost))throw new Error('Invalid Nodal tail cost');
        capacityOwner?.require(cost);
        const plan=cost===compiled.cost&&tailCost==null?compiled:{...compiled,cost,...(tailCost==null?{}:{tailCost})},id='plan-'+(++sequence),/** @type {import('../ts/nodal/player').PreparedPlan} */ record=/** @type {any} */ ({id,plan,ready:false,workerPlanId,dynamicInstalled:new Map((prepared?.pitches??[]).map(item=>[item.hz,true]))});
        record.promise=new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>{
            pending.delete(id);plans.delete(key);
            background?.forget?.(workerPlanId);
            if(!disposed)node.port.postMessage({type:'forget',id});
            reject(new Error('Nodal plan preparation timed out'));
          },5000);
          pending.set(id,{key,timer,resolve:()=>{record.ready=true;resolve(record);},reject});
        });
        plans.set(key,record);
        const share=policy.rehearse?'rehearsal-'+(++nodalRehearsalSerial):undefined;
        if(share)void record.promise.then(()=>rehearse(share,compiled.referenceHz??220),()=>{});
        try{node.port.postMessage({type:'plan',id,plan,paced:!!control,prepared,share});}
        catch(error){const entry=pending.get(id);if(entry){clearTimeout(entry.timer);pending.delete(id);plans.delete(key);entry.reject(error);}}
        return record.promise;
      })();
      preparing.set(key,work);
      try{const record=await work;preparedReferences.set(instrument,record);return record;}
      finally{if(preparing.get(key)===work)preparing.delete(key);}
    }
    function pin(/** @type {Xen.NodalInstrument} */ instrument) {
      const record=instrument&&preparedReferences.get(instrument);
      if(disposed||!record?.ready||plans.get(record.plan.key)!==record)return false;
      pins.set(record,(pins.get(record)??0)+1);return true;
    }
    function unpin(/** @type {Xen.NodalInstrument} */ instrument) {
      const record=instrument&&preparedReferences.get(instrument);if(!record)return false;
      const count=pins.get(record)??0;
      if(count<=1){
        pins.delete(record);
        // A retained old program may still sound, but needs no speculative
        // grid jobs once its last selection owner has left. Existing DSP and
        // installed coefficients remain valid for its natural tails.
        if(count===1){record.gridPreparation?.dispose();record.gridPreparation=null;if(record.frequencyState){record.frequencyState.latest=null;record.frequencyState.generation++;if(record.frequencyState.timer!==null)clearTimeout(record.frequencyState.timer);record.frequencyState.timer=null;}}
      }else pins.set(record,count-1);
      return count>0;
    }
    async function preparePcmPoc(/** @type {Xen.NodalInstrument} */ instrument,/** @type {import('../ts/nodal/player').NoteRequest} */ options={}){
      if(!pocEnabled||disposed)throw new Error('Nodal PCM PoC is disabled');
      if(pocPending||pocWorker)throw new Error('Nodal PCM PoC already preparing');
      const record=instrument&&preparedReferences.get(instrument);
      if(!record?.ready||plans.get(record.plan.key)!==record)throw new Error('Nodal program not prepared');
      if(!pocExactFixed(options))throw new Error('G1 only supports fixed duration without live modulation');
      const frequency=options.frequency??instrument.referenceHz,velocity=options.velocity??.7,
        gain=options.gain??.7,durationSec=options.durationSec??instrument.articulation.durationSec,
        seed=options.seed??instrument.seed;
      if(!Number.isFinite(frequency)||frequency<5||frequency>12000||
         !Number.isFinite(velocity)||velocity<0||velocity>1||
         !Number.isFinite(gain)||gain<0||gain>1||
         !Number.isFinite(durationSec)||durationSec<.02||durationSec>1.5)
        throw new Error('G1 PCM note outside bounded render contract');
      if(typeof Worker!=='function'||typeof Blob!=='function'||typeof URL?.createObjectURL!=='function')
        throw new Error('G1 requires an offline worker (no main-thread rendering)');
      const plan=record.plan,id=++pocSequence,spec=pocSpec(instrument,options),planId=record.id;
      let /** @type {Worker | undefined} */ worker,/** @type {string | undefined} */ url;
      try {
        const spawned=spawnPreviewWorker('xensonar-nodal-pcm-poc');
        url=spawned.url;
        worker=spawned.worker;pocWorker=worker;
        const /** @type {import('../ts/nodal/preparation').RenderedByWorker} */ result=await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(new Error('Nodal PCM PoC render timed out')),15000);
          /** @type {Worker} */ (worker).onmessage=(/** @type {MessageEvent<import('../ts/nodal/preparation').RenderAnswer>} */ {data})=>{clearTimeout(timer);data.type==='rendered'?resolve(data):reject(new Error(data.message||'PCM render failed'));};
          /** @type {Worker} */ (worker).onerror=(/** @type {Xen.FieldInput} */ event)=>{event.preventDefault?.();clearTimeout(timer);reject(new Error('PCM worker failed'));};
          /** @type {Worker} */ (worker).postMessage({plan,options:{frequency,velocity,gain,durationSec,seed},sampleRate:context.sampleRate});
        });
        if(disposed||plans.get(record.plan.key)!==record||pocSequence!==id)throw new Error('PCM PoC state changed during render');
        const left=result.left??result.pcm,right=result.right??null;
        if(result.sampleRate!==context.sampleRate||!(left instanceof Float32Array)||
           left.length<1||left.length>context.sampleRate*6||
           (right!=null&&(!(right instanceof Float32Array)||right.length!==left.length)))
          throw new Error('Invalid PCM render result');
        for(let i=0;i<left.length;i++)if(!Number.isFinite(left[i])||
           (right!=null&&!Number.isFinite(right[i])))throw new Error('Non-finite PCM output');
        // G1 install is explicit. No PCM note may start before Worklet ACK.
        const frames=left.length;
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>{pocPending=null;reject(new Error('PCM install ACK timeout'));},2000);
          pocPending={id,timer,resolve,reject};
          try{node.port.postMessage({type:'pcm-poc-install',pcmId:id,planId,left,right},right?[left.buffer,right.buffer]:[left.buffer]);}
          catch(error){clearTimeout(timer);pocPending=null;reject(error);}
        });
        if(disposed||plans.get(record.plan.key)!==record||pocSequence!==id)throw new Error('PCM PoC changed after ACK');
        pcmPoc={id,planId,spec,frames,rate:context.sampleRate};
        return {...pcmPoc};
      } finally {
        if(worker)worker.terminate();if(url)URL.revokeObjectURL(url);
        if(pocWorker===worker)pocWorker=null;
      }
    }
    const /** @type {Map<string, import('../ts/nodal/player').HeldVoice>} */ holdHandles=new Map();
    // Remember terminated gestures independently of live voice allocation. Bounded
    // by keyboard/lane identities; a Mute CUT never marks a gesture as released.
    const /** @type {Map<string, number>} */ terminalHoldEpochs=new Map(), terminalHoldEpochLimit=128;
    function endHoldGesture(/** @type {string} */ lane,/** @type {string} */ keyId,/** @type {number} */ epoch){
      if(disposed||typeof keyId!=='string'||!keyId||!Number.isFinite(epoch)||!lane)return false;
      const key=String(lane)+':'+keyId;
      const current=holdHandles.get(key);
      if(current&&current.epoch>epoch)return false; // a stale key-up cannot end a new gesture
      const previous=terminalHoldEpochs.get(key);
      if(previous!==undefined&&epoch<=previous)return true;
      terminalHoldEpochs.delete(key);terminalHoldEpochs.set(key,epoch);
      if(terminalHoldEpochs.size>terminalHoldEpochLimit)terminalHoldEpochs.delete(/** @type {string} */ (terminalHoldEpochs.keys().next().value));
      return true;
    }
    /**
     * Would this update tell the clock in the processor anything new?
     * @param {import('../ts/nodal/player').SentClock | undefined} c
     * @param {import('../ts/live/holdGesture').HoldClock} clock
     * @param {import('../ts/nodal/player').NoteRequest} options
     * @param {number} frequency
     * @param {number} velocity
     * @param {number} gain
     * @param {number} duration
     * @param {number} seed
     * @param {number | null} pcmId
     */
    function sameClockControl(c,clock,options,frequency,velocity,gain,duration,seed,pcmId){
      if(!c||c.interval!==clock.intervalMs||(c.warpV??0)!==(clock.warp?.v??0)/* LIVE-TEMPO-01: a new tempo map is a clock update */||c.frequency!==frequency||c.velocity!==velocity||c.gain!==gain||
        c.duration!==duration||c.seed!==seed||c.pcmId!==pcmId||c.volumeCurve!==options.volumeCurve||
        c.pitchCurve!==options.pitchCurve||c.attackSec!==options.attackSec||c.releaseSec!==options.releaseSec||
        !Array.isArray(clock.pattern)||c.pattern.length!==clock.pattern.length||
        (!!c.pitchRatios)!==(!!clock.pitchRatios)||
        (clock.pitchRatios&&(/** @type {number[]} */ (c.pitchRatios).length!==clock.pitchRatios.length||/** @type {number[]} */ (c.pitchRatios).some((r,i)=>r!==/** @type {number[]} */ (clock.pitchRatios)[i])))||
        JSON.stringify(c.slotVolumes??null)!==JSON.stringify(clock.slotVolumes??null)||
        JSON.stringify(c.slotMicrotiming??null)!==JSON.stringify(clock.slotMicrotiming??null))return false;
      for(let i=0;i<c.pattern.length;i++)if(c.pattern[i]!==clock.pattern[i])return false;
      return true;
    }
    /**
     * @param {import('../ts/live/holdGesture').HoldClock} clock
     * @param {import('../ts/nodal/player').NoteRequest} options
     * @param {number} frequency
     * @param {number} velocity
     * @param {number} gain
     * @param {number} duration
     * @param {number} seed
     * @param {number | null} pcmId
     * @returns {import('../ts/nodal/player').SentClock}
     */
    function rememberClockControl(clock,options,frequency,velocity,gain,duration,seed,pcmId){
      return {interval:clock.intervalMs,warpV:clock.warp?.v??0,pattern:clock.pattern.slice(),pitchRatios:clock.pitchRatios?.slice()??null,slotVolumes:clock.slotVolumes?.slice()??null,slotMicrotiming:clock.slotMicrotiming?.slice()??null,frequency,velocity,gain,duration,seed,pcmId,
        volumeCurve:options.volumeCurve,pitchCurve:options.pitchCurve,attackSec:options.attackSec,releaseSec:options.releaseSec};
    }
    /** @returns {import('../ts/nodal/player').NoteHandle | null} */
    function noteOn(/** @type {Xen.NodalInstrument} */ instrument, /** @type {import('../ts/nodal/player').NoteRequest} */ options = {}, startSec = context.currentTime) {
      const traceId=options.traceId??(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled?__XenAudioProbe.begin(options.admissionLane??'nodal',startSec,'renderer-direct'):null);
      if (disposed || context.state !== 'running') { if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-player',options.admissionLane??'nodal','context',startSec,traceId);return null; }
      const prepared = instrument && preparedReferences.get(instrument);
      if (!prepared?.ready || prepared.plan.silent || !Number.isFinite(startSec) || startSec < context.currentTime - .008 || startSec > context.currentTime + 2) { if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-player',options.admissionLane??'nodal',!prepared?.ready?'not-prepared':startSec<context.currentTime-.008?'late':'invalid-start',startSec,traceId);return null; }
      const frequency = options.frequency ?? instrument.referenceHz, velocity = options.velocity ?? .7;
      if (!Number.isFinite(frequency) || frequency < 5 || frequency > 12000 || !Number.isFinite(velocity) || velocity < 0 || velocity > 1) return null;
      const gain=options.gain??.7,duration=options.durationSec??instrument.articulation.durationSec;
      if(!Number.isFinite(gain)||gain<0||gain>1||!Number.isFinite(duration)||duration<.02||duration>30)return null;
      for(const key of /** @type {('attackSec' | 'releaseSec')[]} */ (['attackSec','releaseSec']))if(options[key]!=null&&(!Number.isFinite(options[key])||options[key]<0||options[key]>3))return null;
      if (plans.get(prepared.plan.key) !== prepared) {if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-player',options.admissionLane??'nodal','plan-evicted',startSec,traceId);return null;}
      // G5: a repeated Hold pulse owns the SAME admitted physical voice/ticket.
      // Dynamic Hold is deliberately DSP; it is not the fixed-note PCM cache.
      const holdKey=typeof options.nodalHoldKeyId==='string'&&options.nodalHoldKeyId
        ?String(options.routeLane??options.admissionLane)+':'+options.nodalHoldKeyId:null;
      const holdEpoch=Number.isFinite(options.nodalHoldGestureEpochMs)?/** @type {number} */ (options.nodalHoldGestureEpochMs):0;
      const holdCandidate=holdKey?holdPcmCandidate(prepared,instrument,options,frequency,velocity,gain):null;
      prioritizeHoldAttack(holdCandidate);
      const holdTemplate=holdCandidate?holdPcmEntries.get(holdCandidate.key):null;
      if(holdCandidate&&!holdTemplate)holdPcmRequest(holdCandidate);
      const oldHold=holdKey?holdHandles.get(holdKey):null;
      if(holdKey&&(terminalHoldEpochs.get(holdKey)??-Infinity)>=holdEpoch)return null;
      if(oldHold&&oldHold.epoch===holdEpoch&&oldHold.planId===prepared.id&&active.has(oldHold.id)){
        const record=/** @type {import('../ts/nodal/player').ActiveNote} */ (active.get(oldHold.id));
        if(record.holdPcmEntry&&!holdTemplate&&record.holdPcmEntry.frequency!==frequency){
          // Never reuse the wrong PCM pitch. Retire first, then pass through
          // normal DSP admission; this is an intentionally bounded cold miss.
          oldHold.handle.cut();
        }
        if(!record.cutRequested&&!record.releasing){
          if(options.nodalHoldClock&&sameClockControl(record.lastClockControl,options.nodalHoldClock,options,
            frequency,velocity,gain,duration,options.seed??instrument.seed,holdTemplate?.id??null)){
            holdPcmStats.clockUpdatesSuppressed++;return oldHold.handle;
          }
          try{
            if(holdTemplate&&record.holdPcmEntry!==holdTemplate){
              if(record.holdPcmEntry)record.holdPcmEntry.uses=Math.max(0,record.holdPcmEntry.uses-1);
              record.holdPcmEntry=holdTemplate;holdTemplate.uses++;holdTemplate.touched=Date.now();holdPcmStats.hits++;
            }
            node.port.postMessage({type:options.nodalHoldClock?'hold-clock-update':'hold-retrigger',holdClock:options.nodalHoldClock,id:oldHold.id,startSec,holdEpoch,
            pcmHoldId:holdTemplate?.id??null,
            options:{frequency,velocity,gain,durationSec:duration,held:true,seed:options.seed??instrument.seed,
              nodalHoldIntervalMs: options.nodalHoldIntervalMs,volumeCurve:options.volumeCurve,pitchCurve:options.pitchCurve,attackSec:options.attackSec,releaseSec:options.releaseSec}});
            if(options.nodalHoldClock){
              record.lastClockControl=rememberClockControl(options.nodalHoldClock,options,frequency,velocity,gain,duration,options.seed??instrument.seed,holdTemplate?.id??null);
              holdPcmStats.clockUpdatesSent++;
            }
            return oldHold.handle;
          }catch{return null;}
        }
      }
      if(oldHold&&holdEpoch<oldHold.epoch)return null; // late pulse from released gesture
      // Real note-ons outrank a speculative cache render; cancel before admission.
      if(g2Worker&&g2Cancel)g2Cancel();
      // G2 is opt-in for certified fixed-event voices; normal/held voices remain Live.
      const g2Requested=options.pcmG2===true&&g2Eligible(options);
      // Unsupported dynamic notes never become PCM, even when marked G2.
      const g2Key=g2Requested?g2CacheKey(prepared,instrument,options):null;
      const g2Entry=g2Key?g2Entries.get(g2Key):null;
      const g2Mode=options.pcmG2Mode??'auto';
      if(g2Requested&&g2Mode==='pcm'&&!g2Entry)return null;
      const useG2=!!g2Entry&&g2Mode!=='dsp';
      // CostGate-01: only a verified resident G2 hit can use the cheaper admission.
      // One admission unit is an EXPERIMENTAL cap (not a measured CPU percentage).
      const pcmCostMode=useG2&&globalThis.__XenNodalPcmCostLab?.mode==='pcm-aware'?'pcm-aware':'legacy';
      const admissionCost=holdTemplate?Math.min(prepared.plan.cost,1):
        pcmCostMode==='pcm-aware'?Math.min(prepared.plan.cost,1):prepared.plan.cost;
      const wantsG3=options.pcmG3Capture===true&&g2Requested&&!useG2&&g2Mode==='auto';
      const g3Requested=wantsG3&&!g3Pending&&!g2Worker&&!g2Pending;
      const usePcm=options.pcmPoc===true;
      if(usePcm&&(!pocEnabled||!pocExactFixed(options)||!pcmPoc||
         pcmPoc.planId!==prepared.id||pcmPoc.spec!==pocSpec(instrument,options)))return null;
      const limit=maxCost;
      if (policy.preserveTails!==true && (active.size >= maxVoices || admissionCost + activeCost > limit)) {
        // Release only spent natural tails. Fresh/held attacks retain ownership.
        for(const [id,record] of active){
          if(!record.natural || (!record.releasing && record.gateEnd > context.currentTime - .008))continue;
          node.port.postMessage({type:'retire',id});release(id);
          if(active.size<maxVoices && admissionCost+activeCost<=limit)break;
        }
      }
      const ticket = admissionGate.tryAcquire(active.size,activeCost,admissionCost,options.admissionLane);
      if (!ticket) {const reason=/** @type {string} */ (admissionGate.reason==='global-ticket'&&capacityRejected?'context-dsp-budget':admissionGate.reason);
        if(globalThis.__XenNodalPcmCostLab?.stats){const stats=globalThis.__XenNodalPcmCostLab.stats;
          if(pcmCostMode==='pcm-aware')stats.pcmAwareRejected++;else if(useG2)stats.pcmLegacyRejected++;else stats.dspRejected++;}
        if(admissionGate.reason==='dsp-budget')try{node.port.postMessage({type:'reclaim-pressure',cost:admissionCost});}catch{}
        counters.rejected++;rejectReasons[reason]=(rejectReasons[reason]??0)+1; if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-player',options.admissionLane??'nodal',reason,startSec,traceId);return null; }
      const id = 'voice-' + (++sequence); active.set(id, {ticket, lane:options.admissionLane??'nodal', traceId:traceId??null,startSec,planId: prepared.id, cost: admissionCost, natural:prepared.plan.kernelVersion==='coupled-modal-v2'&&prepared.plan.tailSec>0, gateEnd:options.held===true?Infinity:startSec+(options.durationSec??instrument.articulation.durationSec), releasing:false}); activeCost += admissionCost;
      // Count final Worklet-confirmed admissions, not merely submitted host tickets.
      // A lease is tied to the same existing voice ticket, never a parallel owner.
      const activeRecord=/** @type {import('../ts/nodal/player').ActiveNote} */ (active.get(id));
      activeRecord.pcmCostMode=pcmCostMode;activeRecord.pcmAdmissionSavings=prepared.plan.cost-admissionCost;
      if(holdTemplate){activeRecord.holdPcmEntry=holdTemplate;holdTemplate.uses++;holdTemplate.touched=Date.now();holdPcmStats.hits++;}
      activeRecord.g2Chosen=useG2;
      if(g2Requested){
        if(useG2){g2Entry.uses++;g2Entry.touched=Date.now();activeRecord.g2Entry=g2Entry;activeRecord.g2Hit=true;}
        else if(g2Mode==='dsp')activeRecord.g2Bypassed=true;
        else{
          activeRecord.g2Missed=true;
          if(g2Mode==='auto'&&!wantsG3)activeRecord.g2Candidate={key:/** @type {string} */ (g2Key),planKey:prepared.plan.key,planId:prepared.id,
            plan:prepared.plan,frequency,options:{frequency,velocity,gain,durationSec:duration,seed:options.seed}};
        }
      }
      let /** @type {number | null} */ g3Token=null;
      if(g3Requested){
        // Allocate bounded buffers on the main thread and transfer before note-on.
        // Worklet does not allocate these in the render callback.
        const frames=Math.floor(Math.min(1.5,2097152/(2*4*context.sampleRate))*context.sampleRate);
        if(frames>=128){
          const token=++g3Serial;
          const timer=setTimeout(()=>{
            if(g3Pending?.token===token){g3CancelPending();g3RecordError('Capture timeout');}
          },6000);
          g3Pending={token,timer,planId:prepared.id,planKey:prepared.plan.key,key:/** @type {string} */ (g2Key),frequency};
          try{
            const left=new Float32Array(frames),right=new Float32Array(frames);
            node.port.postMessage({type:'pcm-g3-arm',token,planId:prepared.id,left,right},[left.buffer,right.buffer]);
            g3Token=token;
          }catch(e){g3CancelPending();g3RecordError(e?.message||e);}
        }
      }
      let /** @type {Promise<void> | null} */ started = null;
      if (options.confirmStart === true) {
        started = new Promise((resolve, reject) => {
          const timer = setTimeout(() => { confirmStart(id, new Error('Nodal: audio worklet did not confirm note start')); dispose(); }, 1200);
          pendingStarts.set(id, {timer, resolve, reject});
        });
        // Other callers may release the note before awaiting acknowledgement.
        started.catch(() => {});
      }
      try { node.port.postMessage({type: 'note', id, planId: prepared.id, startSec, firstHit: options.firstHit === true, pcmPocId:usePcm?/** @type {{ id: number }} */ (pcmPoc).id:null,pcmG2Id:useG2?g2Entry.id:null,pcmHoldId:holdTemplate?.id??null,pcmAdmissionPolicy:pcmCostMode,pcmG2Candidate:g2Requested&&!useG2,pcmG3CaptureToken:g3Token,lane:options.admissionLane,routeLane:options.routeLane,mixLane:options.mixLane,agentIndex:options.agentIndex, holdEpoch:holdKey?holdEpoch:null,holdClock:options.nodalHoldClock,options: {frequency, velocity, gain,
        durationSec:duration, held: options.held === true, seed: options.seed ?? instrument.seed,
        nodalHoldIntervalMs: options.nodalHoldIntervalMs,
        volumeCurve: options.volumeCurve, pitchCurve: options.pitchCurve, attackSec: options.attackSec, releaseSec: options.releaseSec,
        nodalTimbreEnabled:options.nodalTimbreEnabled===true&&!!holdKey,
        nodalTimbreX:Number.isFinite(options.nodalTimbreX)?Math.max(0,Math.min(1,/** @type {number} */ (options.nodalTimbreX))):.5}}); }
      catch (error) { if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-player',options.admissionLane??'nodal','submit-error',startSec,traceId,{voiceId:id,programId:prepared.id});confirmStart(id, error);if(g3Token)g3CancelPending();if(activeRecord.g2Entry)activeRecord.g2Entry.uses=Math.max(0,activeRecord.g2Entry.uses-1);
        release(id); throw error; }
      if(options.nodalHoldClock)activeRecord.lastClockControl=rememberClockControl(options.nodalHoldClock,options,
        frequency,velocity,gain,duration,options.seed??instrument.seed,holdTemplate?.id??null);
      counters.submitted++;
      if(typeof __XenAudioProbe!=='undefined'&&__XenAudioProbe.enabled)__XenAudioProbe.record('nodal-player',options.admissionLane??'nodal','submitted',startSec,traceId,{voiceId:id,programId:prepared.id});
      const holdVoice=Object.freeze({id,isHoldClock:!!options.nodalHoldClock, backend:usePcm||useG2||holdTemplate?'pcm':'dsp', runtimeBackend:()=>{const r=active.get(id);return r?(r.holdPcmEntry?'hold-pcm':r.g2Entry?'g2-pcm':usePcm?'poc-pcm':'live-dsp'):null;}, started, noteOff: () => { const record=active.get(id);if(record&&!record.cutRequested){if(record.holdPcmEntry||(!usePcm&&!useG2)){record.releasing=true;node.port.postMessage({type: 'release', id});}if(holdKey&&holdHandles.get(holdKey)?.id===id){endHoldGesture(/** @type {string} */ (options.routeLane??options.admissionLane),/** @type {string} */ (options.nodalHoldKeyId),holdEpoch);holdHandles.delete(holdKey);}} },
        cut:()=>{const record=active.get(id);if(!record||record.cutRequested)return false;record.cutRequested=true;if(holdKey&&holdHandles.get(holdKey)?.id===id)holdHandles.delete(holdKey);node.port.postMessage({type:'cut',id});return true;},
        setFrequency: hz => { if (usePcm||useG2||!!active.get(id)?.holdPcmEntry||!active.has(id) || !Number.isFinite(hz) || hz < 5 || hz > 12000) return false; node.port.postMessage({type: 'frequency', id, frequency: hz}); return true; },
        setTimbreX:x=>{if(!holdKey||!active.has(id)||!Number.isFinite(x)||options.nodalTimbreEnabled!==true)return false;
          node.port.postMessage({type:'nodal-hold-x',id,holdEpoch,x:Math.max(0,Math.min(1,x))});return true;}});
      if(holdKey)holdHandles.set(holdKey,{id,epoch:holdEpoch,planId:prepared.id,handle:holdVoice});
      return holdVoice;
    }
    // At most one frequency job per preset is in flight. When moving roots
    // change faster than worker throughput, keep only the latest snapshot;
    // no stale coefficients or catch-up stream may reach the AudioWorklet.
    function dispatchFrequencyJob(/** @type {import('../ts/nodal/player').PreparedPlan} */ record){
      const state=/** @type {import('../ts/nodal/player').FrequencyState} */ (record.frequencyState);
      if(disposed||state.inflight||state.timer!==null||!state.latest||state.failedGeneration===state.generation||plans.get(record.plan.key)!==record)return;
      const current=state.latest.filter(hz=>!state.installed.has(hz)).slice(0,8),generation=state.generation;
      if(!current.length)return;
      state.inflight=true;
      /** @type {NonNullable<typeof background>} */ (background).prepareFrequencies(/** @type {number} */ (record.workerPlanId),current,context.sampleRate).then(prepared=>{
        if(!disposed&&state.generation===generation&&plans.get(record.plan.key)===record){
          node.port.postMessage({type:'pitches',id:record.id,prepared});
          for(const hz of current){state.installed.delete(hz);state.installed.set(hz,true);if(state.installed.size>64)state.installed.delete(/** @type {number} */ (state.installed.keys().next().value));}
        }
      }).catch(()=>{
        // Do not run a synchronous main-thread fallback on worker failure.
        // Uncached tones remain playable through the Worklet's own coefficients.
        if(state.generation===generation)state.failedGeneration=generation;
      }).finally(()=>{
        state.inflight=false;
        if(!disposed&&state.generation!==generation)dispatchFrequencyJob(record);
        else if(!disposed&&state.latest?.some(hz=>!state.installed.has(hz))&&state.failedGeneration!==generation){
          state.timer=setTimeout(()=>{state.timer=null;dispatchFrequencyJob(record);},12);
        }
      });
    }
    function prepareFrequencies(/** @type {Xen.NodalInstrument} */ instrument,/** @type {number[]} */ frequencies,family='particle'){
      const record=preparedReferences.get(instrument);
      if(disposed||!record?.ready||plans.get(record.plan.key)!==record||!Array.isArray(frequencies)||frequencies.length>32||!['wave','particle'].includes(family))return false;
      // Preserve both current families when they share a timbre.
      const families=record.frequencyFamilies??(record.frequencyFamilies=new Map());families.set(family,frequencies.slice());
      const /** @type {Set<number>} */ combined=new Set();for(const values of families.values())for(const hz of values)combined.add(hz);
      // Promote imminent exact Hz within the existing grid job. No second
      // coefficient calculation/packet is needed for frequencies it covers.
      record.gridPreparation?.prioritize?.([...combined]);
      const current=[...combined].filter(hz=>!record.gridPreparation?.covers?.(hz));
      if(background&&record.workerPlanId!=null&&typeof background.prepareFrequencies==='function'){
        const state=record.frequencyState??(record.frequencyState={generation:0,inflight:false,latest:null,installed:record.dynamicInstalled,timer:null,failedGeneration:-1});
        // Avoid reposting identical root sets (the same order is preserved).
        if(state.latest?.length===current.length&&state.latest.every((hz,i)=>hz===current[i]))return true;
        // A changed approach changes priority, not the acoustic identity of a
        // valid in-flight exact-Hz packet. Keep it, reorder only future work.
        if(state.latest?.length===current.length){
          const previous=new Set(state.latest);
          if(current.every(hz=>previous.has(hz))){state.latest=current;dispatchFrequencyJob(record);return true;}
        }
        state.latest=current;state.generation++;
        if(state.timer!==null){clearTimeout(state.timer);state.timer=null;}dispatchFrequencyJob(record);
      }else{
        // Workerless compatibility only; supported browser runtimes never
        // invoke the synchronous controller for moving pitch families.
        node.port.postMessage({type:'pitches',id:record.id,frequencies:control?undefined:current,prepared:control?.preparePacket(record.plan,current,context.sampleRate)});
      }
      return true;
    }
    function prepareGridFrequencies(/** @type {Xen.NodalInstrument} */ instrument,/** @type {number[]} */ frequencies){
      const record=preparedReferences.get(instrument);
      if(disposed||!record?.ready||plans.get(record.plan.key)!==record||!Array.isArray(frequencies)||frequencies.length>2048||frequencies.some(hz=>!Number.isFinite(hz)||hz<5||hz>12000)||!control)return false;
      if(!record.gridPreparation)record.gridPreparation=createInstrumentPitchPreparation({
        capacity:2048,batchSize:16,pauseMs:12,
        isCurrent:()=>!disposed&&plans.get(record.plan.key)===record,
        prune:removeFrequencies=>node.port.postMessage({type:'pitches',id:record.id,prepared:{bank:'grid',pitches:[],removeFrequencies}}),
        prepare:batch=>{
          if(background){
            if(typeof background.prepareGridFrequencies!=='function')throw new Error('Nodal grid worker adapter unavailable');
            return background.prepareGridFrequencies(/** @type {number} */ (record.workerPlanId),batch,context.sampleRate);
          }
          return control.preparePacket(record.plan,batch,context.sampleRate,false,'grid');
        },
        install:(prepared,batch)=>{
          if(!prepared||prepared.bank!=='grid'||!Array.isArray(prepared.pitches)||prepared.pitches.length!==batch.length||prepared.pitches.some((item,i)=>item.hz!==batch[i]))throw new Error('Invalid Nodal grid handoff');
          node.port.postMessage({type:'pitches',id:record.id,prepared});return true;
        }
      });
      return /** @type {import('../ts/nodal/preparation').PitchPreparation} */ (record.gridPreparation).update(frequencies);
    }
    function route(/** @type {string} */ lane,/** @type {AudioNode} */ main,/** @type {(AudioNode | null | undefined)[]} */ aux=[]){
      if(disposed||!laneRoutes||!main)return false;main=typeof __XenLoopRec!=='undefined'?__XenLoopRec.route(context,lane,/** @type {GainNode} */ (main)):main;const index=lane==='particle'?1:lane==='keyboard'&&laneRoutes.length>2?2:0,owned=laneRoutes[index];
      // NODAL-ROUTE-WITNESS02: record requests separately from real graph edits.
      const audit=typeof routeWitness!=='undefined'?routeWitness:null;
      if(audit)audit.requests++;
      let same=owned.has(main);for(const target of aux)if(target&&!owned.has(target))same=false;for(const target of owned)if(target!==main&&!aux.includes(target))same=false;
      if(same){if(audit)audit.noops++;return true;}
      const next=new Set(/** @type {AudioNode[]} */ ([main,...aux].filter(Boolean)));
      const before=audit?[...owned].map(routeWitnessId):[],after=audit?[...next].map(routeWitnessId):[];
      const physicalMainChanged=owned.size>0&&!owned.has(main);
      if(audit){audit.changes++;if(physicalMainChanged)audit.mainChanges++;
        else if(owned.size>0)audit.auxOnlyChanges++;}
      const laneStats=/** @type {{ changes: number, connects: number, disconnects: number }} */ (audit?(audit.byLane[lane]??(audit.byLane[lane]={changes:0,connects:0,disconnects:0})):null);
      if(laneStats)laneStats.changes++;
      // Original connection algorithm retained byte-for-byte in its DSP effects.
      for(const target of owned)try{node.disconnect(target,index,0);if(audit){audit.disconnects++;laneStats.disconnects++;}}catch{if(audit)audit.disconnectErrors++;}
      owned.clear();for(const target of next){node.connect(target,index,0);owned.add(target);if(audit){audit.connects++;laneStats.connects++;}}
      if(audit&&typeof __XenSoundTrace!=='undefined')__XenSoundTrace.mark('nodal-physical-route-rewire',lane,
        {index,before,after,physicalMainChanged,removed:before.length,added:after.length,
          audioTimeSec:context.currentTime,changes:audit.changes},context);
      return true;
    }
    // Reuse the existing admitted-voice ledger; no second per-note registry.
    // Physical tickets remain held until the consumer confirms each cut.
    function stopLane(/** @type {string} */ lane){
      if(disposed||!['particle','wave'].includes(lane))return 0;
      let count=0;for(const [id,record]of active){if(record.lane!==lane||record.cutRequested)continue;
        record.cutRequested=true;node.port.postMessage({type:'cut',id});count++;}
      return count;
    }
    function stop() { if (!disposed) node.port.postMessage({type: 'stop'}); }
    function dispose() { if (disposed) return;g3CancelPending(); disposed = true;
      if(stage){stage.port.postMessage({type:'dispose'});stage.disconnect();silence?.disconnect();stage=silence=null;}
      holdPcmQueue.length=0;holdPcmWaiting.clear();holdPcmHints.length=0;holdPcmHintWaiting.clear();holdPcmHintPlanId=null;
      if(holdPcmBusy?.timer)clearTimeout(holdPcmBusy.timer);
      if(holdPcmBusy?.renderTimer)clearTimeout(holdPcmBusy.renderTimer);
      if(holdPcmBusy?.job)holdPcmBusy.job.abandoned=true;
      holdPcmBusy=null;
      if(holdPcmWorker)holdPcmWorker.terminate();if(holdPcmWorkerUrl)URL.revokeObjectURL(holdPcmWorkerUrl);
      holdPcmWorker=null;holdPcmWorkerUrl=null;holdPcmEntries.clear();holdPcmBytes=0;
      g2Generation++;if(g2Delay!==null)clearTimeout(g2Delay);g2Delay=null;
      if(g2Cancel)g2Cancel();g2Cancel=null;
      if(g2Worker)g2Worker.terminate();if(g2WorkerUrl)URL.revokeObjectURL(g2WorkerUrl);
      g2Worker=null;g2WorkerUrl=null;
      if(g2Pending){const p=g2Pending;g2Pending=null;clearTimeout(p.timer);p.reject(new Error('G2 disposed'));}
      g2Entries.clear();g2CacheBytes=0;
      pcmPoc=null;pocSequence++;if(pocWorker)pocWorker.terminate();pocWorker=null;if(pocPending){const p=pocPending;pocPending=null;clearTimeout(p.timer);p.reject(new Error('PCM PoC disposed'));}readers.delete(requestDiagnostics);unregisterDiagnostic?.();if(diagnosticPending){clearTimeout(diagnosticPending.timer);diagnosticPending.resolve({status:'disposed'});diagnosticPending=null;}for(const record of plans.values()){record.gridPreparation?.dispose();if(record.frequencyState?.timer!=null)clearTimeout(record.frequencyState.timer);} background?.dispose();preparing.clear(); if(stageTimer!==null)clearTimeout(stageTimer);stageTimer=null;stageQueue.length=0;staged.clear();pins.clear();failAll();capacityOwner?.dispose(); node.port.postMessage({type: 'dispose'}); node.disconnect(); node.port.close(); context.removeEventListener('statechange', onState); }
    function onState() { if (context.state === 'closed') dispose(); }
    context.addEventListener('statechange', onState);
    async function warmFrequencies(/** @type {Xen.NodalInstrument} */ instrument,/** @type {number[]} */ frequencies){
      if(!prepareGridFrequencies(instrument,frequencies))throw new Error('Invalid Nodal pitch preparation request');
      const record=/** @type {import('../ts/nodal/player').PreparedPlan} */ (preparedReferences.get(instrument));await /** @type {import('../ts/nodal/preparation').PitchPreparation} */ (record.gridPreparation).whenReady();
      if(disposed||plans.get(record.plan.key)!==record)throw new Error('Nodal pitch preparation cancelled');
    }
    /** @returns {import('../ts/nodal/player').PlayerSnapshot} */
    function snapshot(){return {outputLanes:laneRoutes?.length??1,preparedWorkloads:[...plans.values()].map(record=>({planId:record.id,...nodalPreparedWorkload(record.plan,context.sampleRate)})),readyPlans: plans.size, activeVoices: active.size, activeCost, maxCost,maxVoices,disposed,controlPrepared:!!control,separateLanes:!!laneRoutes,
      ...counters,rejectReasons:{...rejectReasons},routeWitness:{...routeWitness,
        byLane:Object.fromEntries(Object.entries(routeWitness.byLane).map(([lane,v])=>[lane,{...v}]))},sharedCapacity:capacity?.snapshot()??null,
      gridPreparation:[...plans.values()].filter(record=>record.gridPreparation).map(record=>({planId:record.id,.../** @type {import('../ts/nodal/preparation').PitchPreparation} */ (record.gridPreparation).snapshot()}))};}
    return Object.freeze({holdPcmStatus:()=>({...holdPcmStats,entries:holdPcmEntries.size,bytes:holdPcmBytes,
      queued:holdPcmQueue.length,hintQueued:holdPcmHints.length,busy:!!holdPcmBusy}),warmHoldPitches,preparePcmPoc,pcmPocStatus:()=>({enabled:pocEnabled,ready:!!pcmPoc,...(pcmPoc??{})}),
      pcmG2Status,pcmG2Available,pcmG2Clear,pcmG2Problems:()=>g2Problems.slice(),
      pcmG3Status,pcmG3Problems:()=>g3Problems.slice(),placement:state=>{if(!disposed)node.port.postMessage({type:"placement",state})},prepare,prepareFrequencies,prepareGridFrequencies,warmFrequencies,route,noteOn,endHoldGesture,pin,unpin,stopLane,stop,dispose,requestDiagnostics,
      hasPreparedFrequencies:(instrument,frequencies)=>{const record=instrument&&preparedReferences.get(instrument);return !disposed&&record?.ready&&plans.get(record.plan.key)===record&&Array.isArray(frequencies)&&frequencies.every(hz=>record.gridPreparation?.has?.(hz)||record.dynamicInstalled.has(hz));},
      preparedProgramId:instrument=>{const record=preparedReferences.get(instrument);return !disposed&&record?.ready&&plans.get(record.plan.key)===record?record.id:null},
      isPrepared:instrument=>{const record=preparedReferences.get(instrument);return !disposed&&!!record?.ready&&plans.get(record.plan.key)===record},snapshot});
  }
  return Object.freeze({createPlayer,diagnostics:()=>Promise.all([...readers].map(read=>read()))});
}
const __XenNodalLive = createNodalLiveRuntime({model: __XenNodalModel, kernelFactory: createNodalSynthesisKernel});
