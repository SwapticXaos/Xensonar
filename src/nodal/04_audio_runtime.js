// N20: common currency for the N7 full renderer, not a change to the sound.
// N7's >=3-node attack/hold/gliss matrix saved at least 20.8% against N6.
// Spend 15% for 3 nodes, 20% for 7/12 nodes; only these measured complexity
// classes opt in. Other/V1 plans keep their old price. Tails retain the N5 price
// against the ORIGINAL cost, so the two discounts can never compound.
function nodalLivePlanCosts(/** @type {Xen.NodalPlan} */ plan, sampleRate=48000) {
  const modal=['coupled-modal-v1','coupled-modal-v2'].includes(plan.kernelVersion);
  const nodes=plan.nodes?.length??0, scale=Math.max(1,sampleRate/48000);
  const baseline=(modal?Math.max(plan.cost,Math.ceil(nodes/2)):plan.cost)*scale;
  const v2=plan.kernelVersion==='coupled-modal-v2';
  const discount=nodes===3?.85:nodes===7||nodes===12?.8:1;
  const attack=v2?Math.max(plan.cost*scale,baseline*discount):baseline;
  const tail=v2&&plan.tailSec>0?Math.min(attack,baseline*.75):attack;
  return {attack,tail,baseline,model:'n7-full-v1'};
}
// One cost ledger per AudioContext across explicitly participating Nodal
// players. Physical voice tickets remain owned by the established governor.
// Registration reserves room for the primary transport, never steals tails.
/** @returns {import('../ts/nodal/player').CapacityLedger} */
function createNodalCapacityLedger({maxCost=16,maxVoices=32,primaryReserve=2}={}) {
  let cost=0,voices=0,primaryOwners=0,rejected=0;
  const /** @type {Set<import('../ts/nodal/player').CapacityOwner>} */ owners=new Set(), epsilon=1e-9;
  function reserve(){let units=primaryOwners?primaryReserve:0;for(const owner of owners)if(owner.primary)units=Math.max(units,owner.demand);return units;}
  /** @returns {import('../ts/nodal/player').CapacityOwner} */
  function register(priority='secondary') {
    const /** @type {Set<import('../ts/nodal/player').VoiceTicket>} */ tickets=new Set();let disposed=false;
    const primary=priority==='primary';if(primary)primaryOwners++;
    const /** @type {import('../ts/nodal/player').CapacityOwner} */ owner={
      primary,demand:0,
      require(units){if(!disposed&&primary&&Number.isFinite(units)&&units>0)this.demand=Math.min(maxCost,Math.max(this.demand,units));},
      acquire(units){
        const ceiling=primary?maxCost:maxCost-reserve();
        if(disposed||!Number.isFinite(units)||units<=0||voices>=maxVoices||cost+units>ceiling+epsilon){rejected++;return null;}
        let current=units,released=false;cost+=units;voices++;
        const ticket={
          reduce(next){if(released||!Number.isFinite(next)||next<=0||next>current)return false;cost=Math.max(0,cost+next-current);current=next;return true;},
          release(){if(released)return;released=true;tickets.delete(ticket);cost=Math.max(0,cost-current);if(--voices===0)cost=0;}
        };
        tickets.add(ticket);return ticket;
      },
      dispose(){if(disposed)return;disposed=true;for(const ticket of tickets)ticket.release();if(primary)primaryOwners--;owners.delete(owner);}
    };
    owners.add(owner);return owner;
  }
  return Object.freeze({register,snapshot:()=>({activeCost:cost,activeVoices:voices,maxCost,maxVoices,primaryOwners,primaryReserve:reserve(),players:owners.size,rejected})});
}
// PRECISION02 · the one Thunder hold clock. A held key steps on audio frames, never on the main thread. Nodal's worklet and
// the C11 worklet (Entrophon, classic sounds) both run exactly these three functions (their source is put into both worklets),
// so a held key keeps the same grid whatever synth plays it. check: the clock description is valid (gives slot volumes and
// microtiming); time: grid start / interval, a tempo edit keeps the next step number; step: audio frame of step i.
/**
 * @param {import('../ts/live/holdGesture').HoldClock | null | undefined} config
 * @returns {ReturnType<import('../ts/nodal/nodalVoice').HoldClockRules['check']>}
 */
function xenHoldClockCheck(config){
  if(!config||!Number.isFinite(config.startSec)||!Number.isFinite(config.intervalMs)||
    config.intervalMs<4||config.intervalMs>16000||!Array.isArray(config.pattern)||
    config.pattern.length<1||config.pattern.length>256||config.pattern.some(x=>x!==0&&x!==1)||
    (config.pitchRatios!=null&&(!Array.isArray(config.pitchRatios)||config.pitchRatios.length!==config.pattern.length||
    config.pitchRatios.some(x=>!Number.isFinite(x)||x<.25||x>4))))return null;
  const gains=Array.isArray(config.slotVolumes)&&config.slotVolumes.length===config.pattern.length?config.slotVolumes:null;
  const micros=Array.isArray(config.slotMicrotiming)&&config.slotMicrotiming.length===config.pattern.length?config.slotMicrotiming:null;
  if((gains&&gains.some(x=>!Number.isFinite(x)||x<0||x>64))||(micros&&micros.some(x=>!Number.isFinite(x)||x<-.45||x>.45)))return null;
  return {gains,micros};
}
/**
 * @param {import('../ts/nodal/nodalVoice').HoldTimeline | null} old
 * @param {import('../ts/live/holdGesture').HoldClock} config
 * @param {number} rate
 * @param {number} now
 * @param {number} first
 * @returns {import('../ts/nodal/nodalVoice').HoldTimeline}
 */
function xenHoldClockTime(old,config,rate,now,first){
  const interval=config.intervalMs*rate/1000;
  if(old){
    // Do not move the timeline or replay a tick on ordinary control updates.
    // Tempo edits preserve the next not-yet-rendered step number.
    if(old.interval!==interval){
      const next=Math.max(now,Math.round(old.start+old.index*old.interval));
      old.start=next-old.index*interval;old.interval=interval;
    }
    old.warp=config.warp||null;
    return old;
  }
  const start=config.startSec*rate;
  return {start,interval,index:Math.max(0,Math.ceil((first-start-.5)/interval)),warp:config.warp||null};
}
// LIVE-TEMPO-01: with 'warp' (the Live Room tempo map during/after a glide) step i sits on the gliding beat: the beat of the
// clock's start plus i steps (a step is a fixed share of a beat at the follower tempo), turned back into an audio frame through
// the map. No warp: the linear grid as before. No allocation (the start beat is cached on the warp object per start frame).
/**
 * @param {import('../ts/nodal/nodalVoice').HoldStepGrid} c
 * @param {number} i
 */
function xenHoldStepFrame(c,i){const m=Math.max(i===0?0:-.45,c.slotMicrotiming?.[i%c.pattern.length]??0),w=c.warp;
  if(!w)return Math.round(c.start+(i+m)*c.interval);
  const S=w.segs,r=w.rate;let /** @type {number} */ j,/** @type {import('../ts/live/holdGesture').TempoSegment} */ s;
  if(w.s0!==c.start){const t=c.start/r;let b=t*w.base/60;for(j=S.length-1;j>=0;j--){s=S[j];if(t>=s.t0){b=t<s.t1?(s.k===0?s.b0+(t-s.t0)*s.f/60:s.b0+s.f/s.k*(Math.exp(s.k*(t-s.t0)/60)-1)):s.b1+(t-s.t1)*s.to/60;break}}w.s0=c.start;w.sb=b}
  const beat=/** @type {number} */ (w.sb)+(i+m)*c.interval/r*w.key/60;let t=beat*60/w.base;
  for(j=S.length-1;j>=0;j--){s=S[j];if(beat>=s.b0){t=beat<s.b1?(s.k===0?s.t0+(beat-s.b0)*60/s.f:s.t0+60/s.k*Math.log((s.f+s.k*(beat-s.b0))/s.f)):s.t1+(beat-s.b1)*60/s.to;break}}
  return Math.round(t*r)}
const xenHoldClockSource=()=>'{check:'+xenHoldClockCheck+',time:'+xenHoldClockTime+',step:'+xenHoldStepFrame+'}';
/**
 * Runs in the audio thread: its text is the module that is loaded there (createPlayer).
 * @param {typeof createNodalSynthesisKernel} createKernel
 * @param {typeof registerProcessor} register
 * @param {typeof AudioWorkletProcessor} Base
 * @param {number} rate
 * @param {() => number} frameNow
 * @param {import('../ts/nodal/nodalVoice').HoldClockRules} holdClock
 */
function nodalWorkletProcessorFactory(createKernel, register, Base, rate, frameNow, holdClock) {
  const dsp = createKernel();
  // Options come from several callers with different fields, in different order, with whole or broken numbers. Code that has been
  // optimised for one kind is thrown away when another arrives, in the middle of a block. So each message is copied into this one form.
  class Tone{
    constructor(/** @type {Xen.NodalVoiceOptions} */ o){
      this.frequency=.5;this.velocity=.5;this.gain=.5;this.durationSec=.5;this.held=o.held===true;this.seed=o.seed;
      this.frequency=/** @type {number} */ (o.frequency);this.velocity=/** @type {number} */ (o.velocity);this.gain=/** @type {number} */ (o.gain);this.durationSec=o.durationSec;
      this.attackSec=o.attackSec;this.releaseSec=o.releaseSec;this.volumeCurve=o.volumeCurve;this.pitchCurve=o.pitchCurve;this.offlineDurationSec=o.offlineDurationSec;
      this.expression=o.expression;this.nodalTimbreEnabled=o.nodalTimbreEnabled;this.nodalTimbreX=o.nodalTimbreX;
      this.nodalHoldIntervalMs=o.nodalHoldIntervalMs;this.nodalPcmHandoverFrames=o.nodalPcmHandoverFrames;this.holdPitchRatio=o.holdPitchRatio;
    }
  }
  // Plans offered to the silent rehearsal processor; each is taken once.
  const /** @type {Map<string, Xen.NodalPlan>} */ shared=new Map();
  // G1: one explicitly prepared PCM template, no adaptive cache and no new mixer.
  /** @returns {Xen.NodalVoice} */
  function pcmPocVoice(/** @type {Pick<import('../ts/nodal/nodalVoice').StoredPcm, 'left' | 'right'>} */ template) {
    let frame=0,ended=false;
    return {
      process(left,right,start=0,count=left.length-start,add=false){
        const a=template.left,b=template.right??a;
        for(let i=start,end=start+count;i<end;i++){
          const l=frame<a.length?a[frame]:0,r=frame<a.length?b[frame]:0;
          if(add){left[i]+=l;if(right&&right!==left)right[i]+=r;}
          else{left[i]=l;if(right&&right!==left)right[i]=r;}
          if(frame<a.length)frame++;
        }
        if(frame>=a.length)ended=true;
        return !ended;
      },
      // Fixed-duration proof only; never certify held notes or live pitch bends.
      noteOff(){},setFrequency(){return false;},get ended(){return ended;},
      get released(){return false;},get dryEnded(){return false;}
    };
  }
  // C1: prepared, original-kernel PCM. It is a renderer behind the same Nodal
  // Worklet owner (never another scheduler, AudioNode, route or admission gate).
  /** @returns {import('../ts/nodal/preparation').ReusableVoice} */
  function pcmHoldVoice(/** @type {import('../ts/nodal/nodalVoice').HoldPcm} */ template,/** @type {Xen.NodalVoiceOptions} */ initial={}){
    const l=template.left,r=template.right??l;
    let pos=0,ended=false,released=false,releasePos=0,releaseSamples=1,releaseFromSilentGap=false,playbackRatio=1,slotGain=1;
    const handoverFrames=initial.nodalPcmHandoverFrames===128?128:0;
    const stepFrames=Number.isFinite(initial.nodalHoldIntervalMs)&&/** @type {number} */ (initial.nodalHoldIntervalMs)>=15&&/** @type {number} */ (initial.nodalHoldIntervalMs)<=5000
      ?Math.round(rate*/** @type {number} */ (initial.nodalHoldIntervalMs)/1000):Infinity;
    const gateFrames=Number.isFinite(stepFrames)?Math.min(Math.round(rate*.006),Math.floor(stepFrames*.35)):0;
    function reset(/** @type {Xen.NodalVoiceOptions | undefined} */ options){const sourceGain=/** @type {number} */ (Number.isFinite(initial.gain)?initial.gain:template.renderIdentity?.gain);slotGain=Number.isFinite(sourceGain)&&sourceGain>0?Math.max(0,Math.min(4,(options?.gain??sourceGain)/sourceGain)):1;playbackRatio=Number.isFinite(options?.holdPitchRatio)?/** @type {number} */ (/** @type {Xen.NodalVoiceOptions} */ (options).holdPitchRatio):1;pos=0;ended=false;released=false;releasePos=0;releaseFromSilentGap=false;}
    function noteOff(){if(!released){released=true;releasePos=0;releaseFromSilentGap=Number.isFinite(stepFrames)&&pos>=stepFrames;
      releaseSamples=Math.max(64,Math.min(Math.round(rate*3),Math.round(rate*(initial.releaseSec??.18))));}}
    return {reset,noteOff,setFrequency(){return false;},get released(){return released;},
      get ended(){return ended;},get dryEnded(){return ended;},
      process(left,right,start=0,count=left.length-start,add=false){
        // Neutral PCM preserves the exact original integer-indexed path.
        if(playbackRatio!==1){
          for(let i=start;i<start+count;i++){
            const j=Math.floor(pos),frac=pos-j;
            let vl=j<l.length?l[j]*(1-frac)+(j+1<l.length?l[j+1]:0)*frac:0;
            let vr=j<r.length?r[j]*(1-frac)+(j+1<r.length?r[j+1]:0)*frac:0;
            if(released){const t=releaseFromSilentGap?0:Math.max(0,1-releasePos/releaseSamples);vl*=t*t;vr*=t*t;releasePos++;}
            else if(Number.isFinite(stepFrames)){
              const t=pos<stepFrames-gateFrames?1:gateFrames>0?Math.max(0,Math.min(1,(stepFrames-pos)/gateFrames)):0;
              vl*=t;vr*=t;
            }
            if(handoverFrames&&pos<handoverFrames){const t=pos/(handoverFrames-1);vl*=t;vr*=t;}
            if(slotGain!==1){vl*=slotGain;vr*=slotGain;}
            if(add){left[i]+=vl;if(right!==left)/** @type {Float32Array} */ (right)[i]+=vr;}
            else{left[i]=vl;if(right!==left)/** @type {Float32Array} */ (right)[i]=vr;}
            pos+=playbackRatio;
            if(pos>=l.length||(released&&releasePos>=releaseSamples))ended=true;
          }
          return !ended;
        }
        for(let i=start;i<start+count;i++){
          let vl=pos<l.length?l[pos]:0,vr=pos<r.length?r[pos]:0;
          // Key-up: bounded, sample-accurate decay of the last reader. The
          // original physical modal release is NOT asserted by this envelope.
          if(released){const t=releaseFromSilentGap?0:Math.max(0,1-releasePos/releaseSamples);vl*=t*t;vr*=t*t;releasePos++;}
          else if(Number.isFinite(stepFrames)){
            // Shared Hold period: fade the dry reader BEFORE the next tick;
            // a muted next step becomes a true gap without a second clock.
            const t=pos<stepFrames-gateFrames?1:gateFrames>0?
              Math.max(0,Math.min(1,(stepFrames-pos)/gateFrames)):0;
            vl*=t;vr*=t;
          }
          if(handoverFrames&&pos<handoverFrames){const t=pos/(handoverFrames-1);vl*=t;vr*=t;}
          if(slotGain!==1){vl*=slotGain;vr*=slotGain;}
            if(add){left[i]+=vl;if(right!==left)/** @type {Float32Array} */ (right)[i]+=vr;}
          else{left[i]=vl;if(right!==left)/** @type {Float32Array} */ (right)[i]=vr;}
          pos++;
          if(pos>=l.length||(released&&releasePos>=releaseSamples))ended=true;
        }
        return !ended;
      }};
  }
  // C2-1C: a prepared PCM's acoustic identity is verified at its Worklet
  // consumer, not merely implied by a Host cache key or a successful ACK.
  function pcmHoldMatches(/** @type {import('../ts/nodal/nodalVoice').HoldPcm | null | undefined} */ template,/** @type {Xen.NodalVoiceOptions | null | undefined} */ options){
    const a=template?.renderIdentity;
    return !!a&&!!options&&a.frequency===options.frequency&&
      a.velocity===options.velocity&&a.gain===options.gain&&a.seed===options.seed&&
      (a.durationSec==null||a.durationSec===options.durationSec)&&
      (a.held==null||a.held===options.held);
  }
  class NodalProcessor extends Base {
    constructor(/** @type {{ processorOptions?: import('../ts/nodal/nodalVoice').ProcessorPolicy }} */ options={}) {
      super();const policy=options.processorOptions??{};
      this.maxCost=policy.maxCost??8;this.maxVoices=policy.maxVoices??8;this.tailScale=policy.tailCostScale??1;this.separateLanes=!!policy.separateLanes;this.separateKeyboard=!!policy.separateKeyboard;
      /** @type {Omit<import('../ts/nodal/nodalVoice').StoredPcm, 'bytes'> | null} */ this.pcmPoc=null;this.pcmPocPlayed=0;this.dspPocPlayed=0;
      /** @type {Map<number, import('../ts/nodal/nodalVoice').HoldPcm>} */ this.pcmHoldBank=new Map();this.pcmHoldBytes=0;this.pcmHoldPlayed=0;this.pcmHoldRetriggers=0;
      /** @type {Map<number, import('../ts/nodal/nodalVoice').StoredPcm>} */ this.pcmG2=new Map();this.g2CacheBytes=0;this.g2PcmPlayed=0;this.g2DspPlayed=0;this.pcmAwareStarts=0;this.pcmAdmissionSavedUnits=0;
      // G3: at most one pre-armed passive capture. Buffers originate on main thread.
      /** @type {import('../ts/nodal/nodalVoice').NodalHoldCapture | null} */ this.g3Arm=null;this.g3Captures=0;this.g3Aborts=0;this.holdRetriggers=0;this.holdRestartDrops=0;
      // NODAL-PHASER01: four 1-pole allpass stages per channel, coefficient
      // table prepared once per processor (not per step / not in the hot path).
      // Dry/Wet interference produces moving phase notches, NOT a second EQ.
      this.nodalColorSmoothing=1-Math.exp(-1/(rate*.012));
      this.nodalPhaseBlockDecay=Math.pow(1-this.nodalColorSmoothing,128);
      // RTCOMPACT04: precompute exact partial-quantum decay factors once.
      // Off-grid Hold splits no longer call Math.pow on the audio thread.
      this.nodalPhasePartialDecay=new Float64Array(129);
      this.nodalPhasePartialDecay[0]=1;
      for(let n=1;n<128;n++)this.nodalPhasePartialDecay[n]=Math.pow(1-this.nodalColorSmoothing,n);
      this.nodalPhaseCoefficients=new Float32Array(129*4);
      for(let j=0;j<=128;j++){
        const f=180*Math.pow(14,j/128);
        for(let k=0;k<4;k++){
          const hz=Math.min(rate*.43,f*[1,1.5,2.2,3.2][k]);
          const t=Math.tan(Math.PI*hz/rate);
          this.nodalPhaseCoefficients[j*4+k]=(t-1)/(t+1);
        }
      }
      /** @type {Map<string, import('../ts/nodal/nodalVoice').PlanBank>} */ this.plans = new Map();
      /** @type {(import('../ts/nodal/nodalVoice').VoiceSlot | null)[]} */ this.slots = Array(this.maxVoices).fill(null);
      /** Slots from here on are free. */ this.slotEnd=0;this.hasRetired=false;this.cost = 0; this.running = true;this.reclaimNeed=0;this.reclaimUntil=0;this.quietTailMinimumBlocks=Math.max(8,Math.ceil(rate*.020/128));
      // Two quantum-sized buffers per slot are allocated at startup, never during
      // an audio callback. The second quantum is needed only for off-grid holds.
      /** @type {import('../ts/nodal/nodalVoice').NodalVoiceRecord[]} */
      this.records = Array.from({length:this.maxVoices},()=>/** @type {import('../ts/nodal/nodalVoice').NodalVoiceRecord} */ (/** @type {any} */ ({id:null,planId:'',voice:null,plan:null,start:0,pooled:null,cost:0,rendered:false,releaseAtFrame:null,quietTailBlocks:0,
        lane:0,mixLane:'wave',agentIndex:null,panA:1,panB:0,panC:0,panD:1,curA:1,curB:0,curC:0,curD:1,panRamp:0,
        nodalColorEnabled:false,nodalColorTarget:.5,nodalColorCurrent:.5,pcmPoc:false,holdPCM:false,holdPCMId:null,holdPCMFrequency:NaN,
        holdEpoch:null,holdClock:null,holdRetrigger:null,g3:null,
        holdOldL:new Float32Array(256),holdOldR:new Float32Array(256),holdFadeActive:false,holdFadeOrigin:0,holdFadeAt:0,holdFadeFrames:0,
        // Four stages x two channels x previous-in/out; one-time slot memory.
        nodalPhaseState:new Float32Array(16),nodalPhaseClean:true})));
      this.metrics={accepted:0,renderStarted:0,ended:0,rejected:0,processBlocks:0,activeBlocks:0,renderedVoiceFrames:0,peakVoices:0,holdDirectFrames:0,holdGatedFrames:0,holdReaderSwaps:0};
      /** @type {Record<string, number>} */ this.rejectReasons=Object.create(null);
      this.retireL = new Float32Array(128); this.retireR = new Float32Array(128); this.fadeL = new Float32Array(128); this.fadeR = new Float32Array(128);
      /** @type {import('../ts/nodal/playerMessages').LanePlacement} */ this.placementState={};this.panL=new Float32Array(128);this.panR=new Float32Array(128);
      this.particleRetireL=new Float32Array(128);this.particleRetireR=new Float32Array(128);this.hasParticleRetired=false;
      this.keyboardRetireL=new Float32Array(128);this.keyboardRetireR=new Float32Array(128);this.hasKeyboardRetired=false;
      /** @param {MessageEvent<import('../ts/nodal/playerMessages').ToProcessor>} message */
      this.port.onmessage = ({data}) => {
        try {
          /* C2-0C TEST-ONLY control: never changes Nodal note admission. */
          if(data.type==='c2-capture-control'){
            if(data.enabled){this.__c20c={enabled:true,pos:0,frame:0,frames:0,
              limit:Math.round(rate*Math.min(32,Number(data.maxSeconds)||32)),
              l:new Float32Array(2048),r:new Float32Array(2048)};
              this.port.postMessage({type:'c2-capture-status',status:'started'});
            }else{
              const c=this.__c20c;
              if(c?.pos){this.port.postMessage({type:'c2-nodal-audio',frame:c.frame,rate,
                left:c.l.slice(0,c.pos),right:c.r.slice(0,c.pos)});}
              this.port.postMessage({type:'c2-capture-status',status:'stopped',frames:c?.frames??0});
              this.__c20c=null;
            }
            return;
          }
          if(data.type==='diagnostic'){
            // Cold request only: no periodic port traffic or per-sample clock.
            this.port.postMessage({type:'diagnostic',requestId:data.requestId,
              snapshot:{...this.metrics,rejectReasons:{...this.rejectReasons},activeCost:this.cost,
                activeVoices:this.slots.reduce((n,s)=>n+Number(!!s),0),maxCost:this.maxCost,maxVoices:this.maxVoices,
                frame:frameNow(),sampleRate:rate,plans:this.plans.size,pcmPocPlayed:this.pcmPocPlayed,dspPocPlayed:this.dspPocPlayed,pcmPocResident:!!this.pcmPoc,g2CacheEntries:this.pcmG2.size,g2CacheBytes:this.g2CacheBytes,
                pcmHoldEntries:this.pcmHoldBank.size,pcmHoldBytes:this.pcmHoldBytes,
                pcmHoldPlayed:this.pcmHoldPlayed,pcmHoldRetriggers:this.pcmHoldRetriggers,g2PcmPlayed:this.g2PcmPlayed,g2DspPlayed:this.g2DspPlayed,pcmAwareStarts:this.pcmAwareStarts,pcmAdmissionSavedUnits:this.pcmAdmissionSavedUnits,
                g3Captures:this.g3Captures,g3Aborts:this.g3Aborts,g3Armed:!!this.g3Arm,holdRetriggers:this.holdRetriggers,holdRestartDrops:this.holdRestartDrops,
                note:'renderStarted counts first render of DSP or PCM voices, not audible output or measured XRUNs'}});
          } else if (data.type === 'pcm-poc-install') {
            // Control-message only; never allocate/validate large buffers in process().
            const a=data.left,b=data.right;
            if(!this.plans.has(data.planId)||/** @type {import('../ts/nodal/nodalVoice').PlanBank} */ (this.plans.get(data.planId)).building||
               !(a instanceof Float32Array)||a.length<1||a.length>rate*6||
               (b!=null&&(!(b instanceof Float32Array)||b.length!==a.length))||
               !Number.isSafeInteger(data.pcmId)||data.pcmId<1)
              throw new Error('Invalid Nodal PCM POC template');
            this.pcmPoc={pcmId:data.pcmId,planId:data.planId,left:a,right:b??null};
            this.port.postMessage({type:'pcm-poc-ready',pcmId:data.pcmId});
          } else if(data.type==='pcm-g3-arm'){
            const a=data.left,b=data.right;
            if(this.g3Arm||!Number.isSafeInteger(data.token)||data.token<1||
               !this.plans.has(data.planId)||/** @type {import('../ts/nodal/nodalVoice').PlanBank} */ (this.plans.get(data.planId)).building||
               !(a instanceof Float32Array)||!(b instanceof Float32Array)||
               a.length!==b.length||a.length<128||a.length>rate*2||
               a.byteLength+b.byteLength>2097152) {
              this.port.postMessage({type:'pcm-g3-failed',token:data.token,reason:'Capture arm rejected'});
            }else{
              this.g3Arm={token:data.token,planId:data.planId,left:a,right:b,frames:0,invalid:false};
              this.port.postMessage({type:'pcm-g3-armed',token:data.token});
            }
          } else if(data.type==='pcm-g3-disarm'){
            if(this.g3Arm?.token===data.token)this.g3Arm=null;
          } else if(data.type==='pcm-hold-install'){
            const a=data.left,b=data.right,id=data.pcmId,bytes=a?.byteLength+(b?.byteLength||0),identity=data.renderIdentity;
            if(!identity||!Number.isFinite(identity.frequency)||identity.frequency<5||identity.frequency>12000||
              !Number.isFinite(identity.velocity)||identity.velocity<0||identity.velocity>1||
              !Number.isFinite(identity.gain)||identity.gain<0||identity.gain>1||
              !Number.isSafeInteger(identity.seed)||identity.seed<0||identity.seed>4294967295||
              !Number.isSafeInteger(id)||id<1||!this.plans.has(data.planId)||
              /** @type {import('../ts/nodal/nodalVoice').PlanBank} */ (this.plans.get(data.planId)).building||!(a instanceof Float32Array)||
              a.length<128||a.length>Math.ceil(rate*1.65)||
              (b!=null&&(!(b instanceof Float32Array)||b.length!==a.length))||
              bytes>12000000||this.pcmHoldBank.has(id)||this.pcmHoldBank.size>=24||
              this.pcmHoldBytes+bytes>12000000){
              this.port.postMessage({type:'pcm-hold-error',pcmId:id,message:'Hold bank install rejected'});return;
            }
            if(!data.hostValidated)for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i])||(b&&!Number.isFinite(b[i]))){
              this.port.postMessage({type:'pcm-hold-error',pcmId:id,message:'Hold PCM contains nonfinite sample'});return;
            }
            this.pcmHoldBank.set(id,{pcmId:id,planId:data.planId,left:a,right:b??null,bytes,renderIdentity:Object.freeze({...identity})});
            this.pcmHoldBytes+=bytes;
            this.port.postMessage({type:'pcm-hold-ready',pcmId:id});
          } else if(data.type==='pcm-hold-remove'){
            const entry=this.pcmHoldBank.get(data.pcmId);
            if(entry){this.pcmHoldBytes-=entry.bytes;this.pcmHoldBank.delete(data.pcmId);}
          } else if(data.type==='pcm-g2-install'){
            // Port-control only. Host has validated all finite samples before transfer.
            const a=data.left,b=data.right,id=data.pcmId;
            const bytes=a?.byteLength+(b?.byteLength||0);
            if(!Number.isSafeInteger(id)||id<1||!this.plans.has(data.planId)||
              /** @type {import('../ts/nodal/nodalVoice').PlanBank} */ (this.plans.get(data.planId)).building||!(a instanceof Float32Array)||
              !a.length||a.length>rate*6||(b!=null&&(!(b instanceof Float32Array)||b.length!==a.length))||
              bytes>2097152||this.pcmG2.has(id)||this.pcmG2.size>=6||
              this.g2CacheBytes+bytes>2097152){
              this.port.postMessage({type:'pcm-g2-error',pcmId:id,message:'G2 cache install rejected'});return;
            }
            this.pcmG2.set(id,{pcmId:id,planId:data.planId,left:a,right:b??null,bytes});
            this.g2CacheBytes+=bytes;
            this.port.postMessage({type:'pcm-g2-ready',pcmId:id,bytes});
          } else if(data.type==='pcm-g2-remove'){
            const entry=this.pcmG2.get(data.pcmId);
            if(entry){this.g2CacheBytes-=entry.bytes;this.pcmG2.delete(data.pcmId);}
          } else if(data.type==='pcm-g2-clear'){
            this.pcmG2.clear();this.g2CacheBytes=0;
          } else if (data.type === 'pcm-poc-clear') {
            this.pcmPoc=null;
          } else if (data.type === 'plan') {
            if (this.plans.size >= 16 && !this.plans.has(data.id)) throw new Error('Nodal plan bank full');
            const plan=data.like?shared.get(data.like):data.plan,/** @type {import('../ts/nodal/nodalVoice').PooledVoice[]} */ pool=[];
            if(!plan)throw new Error('Nodal plan missing');
            if(data.like)shared.delete(data.like);else if(data.share){if(shared.size>=8)shared.delete(/** @type {string} */ (shared.keys().next().value));shared.set(data.share,plan);}
            if(data.prepared)dsp.installPrepared(plan,data.prepared,rate);
            if(plan.emiliaWeave)dsp.prepareEmiliaFixed(plan,rate);
            const reusable=plan.kernelVersion==='coupled-modal-v2'||(!plan.emiliaWeave&&!plan.emiliaMaterial);
            const tailCost=plan.kernelVersion==='coupled-modal-v2'&&plan.tailSec>0?(plan.tailCost??plan.cost*this.tailScale):plan.cost;
            const target=reusable&&!plan.silent?Math.min(this.maxVoices,Math.floor((this.maxCost+1e-9)/Math.min(plan.cost,tailCost))):0;
            // P2: live players opt into a CONTROL-MESSAGE-PACED pool install.
            // Nothing heavy is built in process(), and no incomplete bank is ready.
            // Unmodified direct/Composer clients retain the original eager protocol.
            if(data.paced===true&&reusable&&!plan.silent&&!data.prepared&&!data.like)throw new Error('P2 paced Nodal pool requires control-prepared coefficients');
            const bank={plan,pool,reusable,building:data.paced===true&&target>0,target,prepared:!!data.prepared||!!data.like};
            if(bank.building){
              this.plans.set(data.id,bank);
              this.port.postMessage({type:'stage-needed',id:data.id});
            }else{
              for(let i=0;i<target;i++){
                const voice=/** @type {import('../ts/nodal/preparation').ReusableVoice} */ (dsp.voice(plan,{},rate));
                if(typeof voice.reset!=='function')throw new Error('Nodal reusable voice unavailable');
                pool.push({voice,busy:false});
              }
              this.plans.set(data.id,bank);
              if(reusable&&!plan.silent&&!data.prepared)dsp.preparePitches?.(plan,[plan.referenceHz??220],rate);
              this.port.postMessage({type:'ready',id:data.id});
            }
          } else if(data.type==='stage'){
            const bank=this.plans.get(data.id);
            if(!bank?.building)return;
            // One state construction per port message; later requests are paced
            // by the host and never scheduled from the audio render callback.
            const voice=/** @type {import('../ts/nodal/preparation').ReusableVoice} */ (dsp.voice(bank.plan,{},rate));
            if(typeof voice.reset!=='function')throw new Error('Nodal reusable voice unavailable');
            bank.pool.push({voice,busy:false});
            if(bank.pool.length<bank.target)this.port.postMessage({type:'stage-needed',id:data.id});
            else{
              bank.building=false;
              this.port.postMessage({type:'ready',id:data.id});
            }
          } else if(data.type==='pitches'){const bank=this.plans.get(data.id);if(bank&&bank.reusable){if(data.prepared)dsp.installPrepared(bank.plan,data.prepared,rate);else dsp.preparePitches?.(bank.plan,/** @type {number[]} */ (data.frequencies),rate);}
          } else if (data.type === 'reclaim-pressure') {
            if(Number.isFinite(data.cost)&&data.cost>0&&data.cost<=this.maxCost){
              this.reclaimNeed=Math.max(this.reclaimNeed,data.cost);this.reclaimUntil=frameNow()+Math.round(rate*.5);
            }
          } else if (data.type === 'forget') { this.plans.delete(data.id);if(this.pcmPoc?.planId===data.id)this.pcmPoc=null;
            for(const [id,entry] of this.pcmG2)if(entry.planId===data.id){this.g2CacheBytes-=entry.bytes;this.pcmG2.delete(id);}
            for(const [id,entry] of this.pcmHoldBank)if(entry.planId===data.id){this.pcmHoldBytes-=entry.bytes;this.pcmHoldBank.delete(id);} }
          else if (data.type === 'note') {
            data.options=new Tone(data.options??{});
            // Without a bank there is no plan either, and the note is rejected below before the bank is used.
            const bank=/** @type {import('../ts/nodal/nodalVoice').PlanBank} */ (this.plans.get(data.planId)),plan=bank?.building?null:bank?.plan,slot=this.slots.indexOf(null);
            const now = frameNow(), start = Math.round(data.startSec * rate);
            const lateGrace = Math.round(rate * (data.firstHit === true ? .35 : .008));
            if (!plan || slot < 0 || !Number.isFinite(start) || start < now - lateGrace || start > now + rate * 2) {
              const reason = !plan ? 'plan missing' : slot < 0 ? 'voice capacity' : !Number.isFinite(start) ? 'invalid start' : start < now - lateGrace ? 'late' : 'too far ahead';
              this.reject(data.id,reason); return;
            }
            const holdPcm=Number.isSafeInteger(data.pcmHoldId)&&/** @type {number} */ (data.pcmHoldId)>0;
            const holdTemplate=holdPcm?this.pcmHoldBank.get(/** @type {number} */ (data.pcmHoldId)):null;
            if(holdPcm&&(!holdTemplate||holdTemplate.planId!==data.planId||
              !Number.isFinite(data.holdEpoch)||data.options?.held!==true||!pcmHoldMatches(holdTemplate,data.options))){
              this.reject(data.id,'pcm-hold-missing');return;
            }
            const g2Pcm=Number.isSafeInteger(data.pcmG2Id)&&/** @type {number} */ (data.pcmG2Id)>0;
            const g2Template=g2Pcm?this.pcmG2.get(/** @type {number} */ (data.pcmG2Id)):null;
            if(g2Pcm&&(!g2Template||g2Template.planId!==data.planId)){
              this.reject(data.id,'pcm-g2-missing');return;
            }
            const usePcm=g2Pcm||(Number.isSafeInteger(data.pcmPocId)&&/** @type {number} */ (data.pcmPocId)>0);
            if(usePcm&&!g2Pcm&&(!this.pcmPoc||this.pcmPoc.pcmId!==data.pcmPocId||this.pcmPoc.planId!==data.planId)){
              this.reject(data.id,'pcm-poc-missing');return;
            }
            // Recompute rather than trust a cost supplied by the host. Only G2 PCM
            // resident under the exact plan can receive the lower voice cost.
            const admissionCost=holdPcm&&holdTemplate?.planId===data.planId
              ?Math.min(plan.cost,1):g2Pcm&&g2Template?.planId===data.planId&&data.pcmAdmissionPolicy==='pcm-aware'
              ?Math.min(plan.cost,1):plan.cost;
            if(this.cost+admissionCost>this.maxCost+1e-9){this.reject(data.id,'voice capacity');return;}
            let /** @type {import('../ts/nodal/nodalVoice').PooledVoice | null} */ pooled=null,/** @type {Xen.NodalVoice} */ voice;
            if(holdPcm){voice=pcmHoldVoice(/** @type {import('../ts/nodal/nodalVoice').HoldPcm} */ (holdTemplate),{...data.options,nodalHoldIntervalMs:data.holdClock?undefined:data.options?.nodalHoldIntervalMs,releaseSec:data.options?.releaseSec??plan.articulation?.releaseSec});this.pcmHoldPlayed++;}
            else if(usePcm){voice=pcmPocVoice(/** @type {Omit<import('../ts/nodal/nodalVoice').StoredPcm, 'bytes'>} */ (g2Pcm?g2Template:this.pcmPoc));
              if(g2Pcm)this.g2PcmPlayed++;else this.pcmPocPlayed++;}
            else if(bank.reusable){
              for(let i=0;i<bank.pool.length;i++)if(!bank.pool[i].busy){pooled=bank.pool[i];break;}
              if(!pooled){this.reject(data.id,'voice capacity');return;}
              voice=pooled.voice;/** @type {import('../ts/nodal/preparation').ReusableVoice} */ (voice).reset(data.options);pooled.busy=true;
            }else voice=dsp.voice(plan,data.options,rate);
            if(!usePcm&&!holdPcm){this.dspPocPlayed++;if(data.pcmG2Candidate===true)this.g2DspPlayed++;}
            const record=/** @type {import('../ts/nodal/nodalVoice').VoiceSlot} */ (this.records[slot]);
            const capture=this.g3Arm?.token===data.pcmG3CaptureToken&&
              this.g3Arm?.planId===data.planId&&!usePcm?this.g3Arm:null;
            if(capture)this.g3Arm=null;
            record.holdClock=null;record.holdPCMId=holdTemplate?.pcmId??null;record.g3=capture;record.holdEpoch=Number.isFinite(data.holdEpoch)?/** @type {number} */ (data.holdEpoch):null;record.holdRetrigger=null;record.holdFadeActive=false;record.releaseAtFrame=null;
            record.id=data.id;record.voice=voice;record.plan=plan;record.planId=data.planId;
            // Inactive means exact DSP/PCM bypass: no extra sample operations.
            record.nodalColorEnabled=data.options?.nodalTimbreEnabled===true&&data.options?.held===true;
            record.nodalColorTarget=record.nodalColorEnabled&&Number.isFinite(data.options.nodalTimbreX)?Math.max(0,Math.min(1,/** @type {number} */ (data.options.nodalTimbreX))):.5;
            // Start dry and ramp into the chosen X colour; no attack latency.
            record.nodalColorCurrent=.5;
            record.nodalPhaseState.fill(0);record.nodalPhaseClean=true;record.start=Math.max(now,start);record.rendered=false;record.pooled=pooled;record.cost=admissionCost;record.quietTailBlocks=0;record.pcmPoc=usePcm||holdPcm;record.holdPCM=holdPcm;record.holdPCMFrequency=holdPcm?/** @type {number} */ (data.options.frequency):NaN;record.lane=data.lane==='particle'?1:this.separateKeyboard&&data.routeLane==='keyboard'?2:0;record.mixLane=['particle','wave','keyboard','resident'].includes(/** @type {string} */ (data.mixLane))?data.mixLane:data.lane;record.agentIndex=Number.isInteger(data.agentIndex)&&/** @type {number} */ (data.agentIndex)>=0&&/** @type {number} */ (data.agentIndex)<32?data.agentIndex:null;this.place(record,true);
            if(data.holdClock&&data.options?.held===true&&['coupled-modal-v1','coupled-modal-v2'].includes(plan.kernelVersion))
              this.setHoldClock(record,data.holdClock,/** @type {import('../ts/nodal/playerMessages').KeyTone} */ (data.options),holdTemplate?.pcmId??null,true,data.firstHit===true);
            this.slots[slot]=record;this.slotEnd=Math.max(this.slotEnd,slot+1);this.cost+=admissionCost;
            if(g2Pcm&&admissionCost<plan.cost){this.pcmAwareStarts++;this.pcmAdmissionSavedUnits+=plan.cost-admissionCost;}
            this.metrics.accepted++;this.metrics.peakVoices=Math.max(this.metrics.peakVoices,this.slots.reduce((n,s)=>n+Number(!!s),0));
            this.port.postMessage({type: 'started', id: data.id, backend:usePcm||holdPcm?'pcm':'dsp'});
          } else if(data.type==='hold-clock-update'){
            data.options=new Tone(data.options);
            const s=this.slots.find(v=>v&&v.id===data.id);
            const t=data.pcmHoldId!=null?this.pcmHoldBank.get(data.pcmHoldId):null;
            if(!s||!s.holdClock||s.voice.released||s.holdEpoch!==data.holdEpoch||
              (data.pcmHoldId!=null&&(!t||t.planId!==s.planId||!pcmHoldMatches(t,data.options))))return;
            this.setHoldClock(s,data.holdClock,/** @type {import('../ts/nodal/playerMessages').KeyTone} */ (data.options),data.pcmHoldId??null);
          } else if(data.type==='hold-retrigger'){
            data.options=new Tone(data.options);
            const s=this.slots.find(v=>v&&v.id===data.id&&v.plan&&(v.plan.kernelVersion==='coupled-modal-v1'||v.plan.kernelVersion==='coupled-modal-v2')&&(!v.pcmPoc||v.holdPCM)&&v.voice&&typeof v.voice.reset==='function');
            const template=Number.isSafeInteger(data.pcmHoldId)?this.pcmHoldBank.get(/** @type {number} */ (data.pcmHoldId)):null;
            if(data.pcmHoldId!=null&&(!template||template.planId!==s?.planId)){
              this.holdRestartDrops++;this.port.postMessage({type:'hold-retrigger-rejected',id:data.id,reason:'stale-pcm'});return;
            }
            const at=Math.round(data.startSec*rate),now=frameNow();
            if(!s||s.voice.released||s.holdEpoch!==data.holdEpoch||!Number.isFinite(at)||at<now-Math.round(rate*.008)||at>now+rate*2){this.holdRestartDrops++;this.port.postMessage({type:'hold-retrigger-rejected',id:data.id,reason:'stale-or-ineligible'});return;}
            // Last scheduled pulse wins. No second physical ticket or voice slot.
            s.holdRetrigger={at,options:data.options,pcmHoldId:template?.pcmId??null};
            this.port.postMessage({type:'hold-retrigger-queued',id:data.id});
          } else if(data.type==='nodal-hold-x'){
            const voice=this.slots.find(v=>v&&v.id===data.id);
            if(voice?.nodalColorEnabled&&voice.holdEpoch===data.holdEpoch&&Number.isFinite(data.x))
              voice.nodalColorTarget=Math.max(0,Math.min(1,data.x));
          } else if(data.type==='placement'){this.placementState=data.state??{};for(let i=0;i<this.slotEnd;i++){const s=this.slots[i];if(s)this.place(s,false)}} else if (data.type === 'release' || data.type === 'frequency') {
            for (const s of this.slots) if (s && s.id === data.id){
              if(s.g3)s.g3.invalid=true; // Dynamic modulation/key-up is not certified PCM.
              if(data.type==='release'){
                s.holdRetrigger=null;
                if(s.holdClock&&!s.holdClock.sounding){
                  // KEY-ATTACK-01: if keyup arrives before quantum 0 has rendered Step 0,
                  // let the initial strike render briefly and release naturally instead of killing it silently.
                  if(!s.rendered&&s.holdClock.index===0&&s.holdClock.pattern[0]===1&&s.start<=frameNow()+Math.round(rate*.05)){
                    const step0=s.holdClock.stepOptions?.[0];
                    s.holdClock=null;
                    if(step0&&typeof s.voice.reset==='function')s.voice.reset(step0);
                    s.releaseAtFrame=s.start+Math.round(rate*.025);
                    continue;
                  }
                  this.finish(this.slots.indexOf(s));continue;
                }
                s.holdClock=null;
                if(!s.rendered){
                  s.releaseAtFrame=s.start+Math.round(rate*.025);
                  continue;
                }
              } // Never reopen a released Hold key.
              data.type === 'release' ? s.voice.noteOff() : s.voice.setFrequency(data.frequency);
            }
          } else if(data.type==='cut'){
            const index=this.slots.findIndex(s=>s&&s.id===data.id);
            if(index>=0){if(/** @type {import('../ts/nodal/nodalVoice').VoiceSlot} */ (this.slots[index]).rendered)this.retire(index);else this.finish(index);}
          } else if (data.type === 'stop') { for(let i=0;i<this.slots.length;i++){const s=this.slots[i];if(!s)continue;
            // A scheduled note which has never rendered owns no audible tail.
            // Rendering a retire fade here would create a phantom early attack.
            s.holdClock=null;s.holdRetrigger=null;s.releaseAtFrame=null;if(!s.rendered)this.finish(i);else if(s.pcmPoc||s.plan.kernelVersion==='coupled-modal-v2')this.retire(i);else s.voice.noteOff();} }
          else if (data.type === 'retire') { const index=this.slots.findIndex(s=>s&&s.id===data.id&&s.plan.kernelVersion==='coupled-modal-v2'&&s.voice.released); if(index>=0)this.retire(index); }
          else if (data.type === 'dispose') { this.g3Arm=null;this.pcmG2.clear();this.g2CacheBytes=0;this.pcmHoldBank.clear();this.pcmHoldBytes=0;this.pcmPoc=null;this.running = false; this.slots.fill(null);this.slotEnd=0; this.plans.clear(); this.cost = 0; }
        } catch (error) {
          // A failed partial pool must not reserve one of the 16 plan slots.
          if(data.type==='plan'||data.type==='stage')this.plans.delete(data.id);
          this.port.postMessage({type: 'error', id: /** @type {{ id?: string }} */ (data).id, message: String(error.message)});
        }
      };
    }
    // PRECISION02: only the audio frame counter clocks a native Nodal roll.
    /**
     * Starts or changes the clock of a held key; false = the clock is not valid and nothing has changed.
     * @param {import('../ts/nodal/nodalVoice').VoiceSlot} s
     * @param {import('../ts/live/holdGesture').HoldClock} config
     * @param {import('../ts/nodal/playerMessages').KeyTone} options tone of the key; steps are relative to it
     * @param {number | null} pcmId prepared attack for `options`
     */
    setHoldClock(s, config, options, pcmId, initial=false, firstHit=false){
      const valid=holdClock.check(config);if(!valid)return false;
      const pitched=config.pitchRatios?.some(r=>r!==1)??false,gains=valid.gains,micros=valid.micros;
      const stepOptions=(pitched||gains?.some(x=>x!==1))?config.pattern.map((_,i)=>new Tone({ ...options,
        ...(pitched?{frequency:options.frequency*/** @type {number[]} */ (config.pitchRatios)[i],holdPitchRatio:/** @type {number[]} */ (config.pitchRatios)[i]}:{}),
        ...(gains?{gain:Math.max(0,Math.min(1,options.gain*gains[i]))}:{})})):null;
      const interval=config.intervalMs*rate/1000;
      if(interval<128)return false;
      const now=frameNow(),old=s.holdClock;
      if(old){
        holdClock.time(old,config,rate,now);
        old.pattern=config.pattern.slice();old.options=options;old.pcmId=pcmId;old.stepOptions=stepOptions;old.slotMicrotiming=micros?.slice()??null;
        if(pcmId!=null&&pcmId!==s.holdPCMId&&old.nextPcmId!==pcmId){
          const template=this.pcmHoldBank.get(pcmId);
          old.nextPcmVoice=template?pcmHoldVoice(template,{...options,nodalHoldIntervalMs:undefined,
            releaseSec:options.releaseSec??s.plan.articulation?.releaseSec}):null;
          old.nextPcmId=pcmId;
        }else if(pcmId==null){old.nextPcmVoice=null;old.nextPcmId=null;}
      }else{
        // KEY-ATTACK-01: if the initial hit of a newly pressed key arrived slightly late at the worklet
        // (clock lag / IPC), anchor step 0 to s.start (now) so it fires immediately instead of skipping
        // an entire Hold interval (+93 ms) and being killed silently on a short key tap.
        const cfg=initial&&firstHit&&s.start>config.startSec*rate+.5&&s.start-config.startSec*rate<=Math.round(rate*.35)
          ?{...config,startSec:s.start/rate}:config;
        const {start,index}=holdClock.time(null,cfg,rate,now,s.start);
        s.holdClock={start,interval,index,warp:config.warp||null,pattern:config.pattern.slice(),options,pcmId,stepOptions,slotMicrotiming:micros?.slice()??null,
          nextPcmVoice:null,nextPcmId:null,sounding:false,attackFrame:0,endFrame:0};
        // Initial admission may arrive late. Align the first actual attack to
        // the next future grid point rather than inserting an off-grid pulse.
        s.start=Math.max(s.start,Math.round(start+index*interval));
      }
      return true;
    }
    /**
     * Adds one block of a held key and starts every step that falls into it.
     * @param {import('../ts/nodal/nodalVoice').ClockedSlot} s
     * @param {Float32Array} left
     * @param {Float32Array} right the same array as `left` for mono
     * @param {number} now frame at which the block begins
     * @param {number} frames
     */
    renderHoldClock(s,left,right,now,frames){
      const c=s.holdClock;let cursor=0;
      while(cursor<frames){
        const absolute=now+cursor;
        let next=holdClock.step(c,c.index);
        if(next<absolute){
          // Bound the catch-up cost for long sessions, then preserve every due step.
          if(!c.warp)c.index=Math.max(c.index,Math.floor((absolute-c.start)/c.interval)-1);
          next=holdClock.step(c,c.index);
          while(next<absolute){next=holdClock.step(c,++c.index)}
        }
        if(next===absolute){
          const slotIndex=c.index%c.pattern.length,active=c.pattern[slotIndex]===1;
          c.index++;c.sounding=false;
          if(active){
            const t=c.pcmId!=null?this.pcmHoldBank.get(c.pcmId):null;
            if(c.pcmId!=null&&(!t||t.planId!==s.planId||!pcmHoldMatches(t,c.options))){
              this.holdRestartDrops++;
            }else if(s.holdPCM&&!t&&c.options.frequency!==s.holdPCMFrequency){
              this.holdRestartDrops++;
            }else{
              if(t&&(!s.holdPCM||s.holdPCMId!==c.pcmId)){
                if(!c.nextPcmVoice||c.nextPcmId!==c.pcmId)throw new Error('Hold PCM reader not control-prepared');
                if(s.pooled){s.pooled.busy=false;s.pooled=null;}
                s.voice=c.nextPcmVoice;c.nextPcmVoice=null;c.nextPcmId=null;
                s.voice.reset(c.stepOptions?c.stepOptions[slotIndex]:c.options);
                s.holdPCM=true;s.pcmPoc=true;s.holdPCMId=c.pcmId;
                this.metrics.holdReaderSwaps++;
                if(s.cost>1){const old=s.cost;s.cost=1;this.cost-=old-1;this.port.postMessage({type:'cost',id:s.id,cost:1});}
              }else s.voice.reset(c.stepOptions?c.stepOptions[slotIndex]:c.options);
              s.holdPCMFrequency=/** @type {number} */ (c.options.frequency);
              c.sounding=true;c.attackFrame=absolute;c.endFrame=holdClock.step(c,c.index);
              this.holdRetriggers++;if(s.holdPCM)this.pcmHoldRetriggers++;
              // Test capture is opt-in; normal rolls send no per-step messages.
              if(this.__c20c?.enabled)this.port.postMessage({type:'c2-hold-clock-tick',id:s.id,frame:absolute,index:c.index-1});
            }
          }
          next=holdClock.step(c,c.index);
        }
        let end=Math.min(frames,next-now);
        if(c.sounding)end=Math.min(end,c.endFrame-now);
        if(end<=cursor){c.sounding=false;continue;}
        if(c.sounding&&!s.voice.ended){
          const gate=Math.max(1,Math.min(64,Math.floor(c.interval*.1)));
          // Unity-gain spans need neither scratch clearing nor a second mix.
          // The bounded final gate retains the established waveform/timeline.
          if(now+end<=c.endFrame-1-gate){
            this.renderPlaced(s,left,right,cursor,end-cursor,true);
            this.metrics.holdDirectFrames+=end-cursor;
          }else{
            this.fadeL.fill(0);this.fadeR.fill(0);
            this.renderPlaced(s,this.fadeL,this.fadeR,cursor,end-cursor,false);
            for(let k=cursor;k<end;k++){
              const gain=Math.min(1,Math.max(0,(c.endFrame-1-now-k)/gate));
              left[k]+=this.fadeL[k]*gain;if(right!==left)right[k]+=this.fadeR[k]*gain;
            }
            this.metrics.holdGatedFrames+=end-cursor;
          }
          this.metrics.renderedVoiceFrames+=end-cursor;
          if(!s.rendered){s.rendered=true;this.metrics.renderStarted++;}
        }
        cursor=end;
        if(now+cursor>=c.endFrame)c.sounding=false;
      }
    }
    /**
     * @param {Float32Array[][]} inputs
     * @param {Float32Array[][]} outputs per lane, then per channel
     */
    process(inputs, outputs) {
      this.metrics.processBlocks++;
      const output = outputs[0]; if (!output?.[0]) return this.running;
      for(let lane=1;lane<outputs.length;lane++){outputs[lane]?.[0]?.fill(0);outputs[lane]?.[1]?.fill(0);}
      const left = output[0], right = output[1] ?? left; left.fill(0); if (right !== left) right.fill(0);
      // Hold repeats reuse their existing voice and admission. The old signal is
      // rendered until the actual attack frame, then crossfaded in AUDIO time;
      // no fade is allowed to begin before its scheduled onset. Never allocate
      // extra voices/tickets or timer-based repeats in this worklet.
      const holdNow=frameNow();
      for(let holdIndex=0;holdIndex<this.slotEnd;holdIndex++){
        const v=/** @type {import('../ts/nodal/nodalVoice').HeldSlot | null} */ (this.slots[holdIndex]),r=v?.holdRetrigger;
        if(!r||r.at>=holdNow+left.length)continue;
        v.holdRetrigger=null;
        try{
          // C2-3A: an invalid Hold command must have zero audio side effects.
          // Validate before advancing the retiring reader or adding fade energy.
          if(r.pcmHoldId!=null){
            const nextTemplate=this.pcmHoldBank.get(r.pcmHoldId);
            if(!nextTemplate||nextTemplate.planId!==v.planId||!pcmHoldMatches(nextTemplate,r.options))
              throw new Error('PCM hold template invalid or mismatched before fade');
          }else if(v.holdPCM&&r.options?.frequency!==v.holdPCMFrequency){
            throw new Error('Changed pitch requires a separately prepared PCM attack');
          }
          if(v.rendered){
            const onset=Math.max(holdNow,r.at),extra=Math.max(0,onset-holdNow);
            // A restart can arrive while the previous fade is still finishing.
            // Fold the old composite into the next resident buffer; do not cut
            // the prior old voice abruptly or allocate another physical voice.
            const prior=v.holdFadeActive,priorOrigin=v.holdFadeOrigin,
              priorAt=v.holdFadeAt,priorFrames=v.holdFadeFrames;
            // First chunk is always the current quantum; only `extra` samples
            // from the following quantum are computed to finish the 128-frame
            // transition, so on-grid retriggers have no additional DSP render.
            for(let chunk=0;chunk<2;chunk++){
              const count=chunk===0?128:extra;
              if(!count)continue;
              this.fadeL.fill(0);this.fadeR.fill(0);
              this.renderPlaced(v,this.fadeL,this.fadeR,0,count,false);
              const base=chunk*128;
              for(let k=0;k<count;k++){
                const frame=holdNow+base+k,ix=frame-priorOrigin;
                const f=prior?Math.max(0,Math.min(1,(frame-priorAt)/127)):1;
                const oldGain=prior?(frame<priorAt?1:1-f):0;
                const newGain=prior?(frame<priorAt?0:f):1;
                const oldL=prior&&ix>=0&&ix<priorFrames?v.holdOldL[ix]:0;
                const oldR=prior&&ix>=0&&ix<priorFrames?v.holdOldR[ix]:0;
                v.holdOldL[base+k]=oldL*oldGain+this.fadeL[k]*newGain;
                v.holdOldR[base+k]=oldR*oldGain+this.fadeR[k]*newGain;
              }
            }
            v.holdFadeOrigin=holdNow;v.holdFadeAt=onset;
            v.holdFadeFrames=128+extra;v.holdFadeActive=true;
          }else v.holdFadeActive=false;
          if(r.pcmHoldId!=null){
            const template=this.pcmHoldBank.get(r.pcmHoldId);
            if(!template||template.planId!==v.planId)throw new Error('PCM hold template invalidated');
            if(!pcmHoldMatches(template,r.options))throw new Error('PCM parameters do not match prepared template');
            if(v.pooled){v.pooled.busy=false;v.pooled=null;}
            v.voice=pcmHoldVoice(template,{...r.options,nodalPcmHandoverFrames:0,releaseSec:r.options?.releaseSec??v.plan.articulation?.releaseSec});v.pcmPoc=true;v.holdPCM=true;
            if(v.cost>1){const old=v.cost;v.cost=1;this.cost-=old-1;
              this.port.postMessage({type:'cost',id:v.id,cost:1});}
            this.pcmHoldRetriggers++;
          }else{
            if(v.holdPCM&&r.options?.frequency!==v.holdPCMFrequency)
              throw new Error('Changed pitch requires a separately prepared PCM attack');
            v.voice.reset(r.options);
          }
          v.holdPCMFrequency=/** @type {number} */ (r.options.frequency);
          v.start=Math.max(holdNow,r.at);v.rendered=false;v.quietTailBlocks=0;
          this.holdRetriggers++;
          if(this.__c20c?.enabled)this.port.postMessage({type:'c2-hold-reset-executed',id:v.id,frame:holdNow,scheduledFrame:r.at});
        }catch(error){this.holdRestartDrops++;this.port.postMessage({type:'hold-retrigger-rejected',id:v.id,reason:String(error.message||error)});}
      }
      // Retire buffers are exceptional control-path fades. Empty blocks never
      // mix/clear 256 zero samples or traverse all 32 prepared voice slots.
      if(this.hasRetired){const count=Math.min(128,left.length);for(let i=0;i<count;i++){left[i]+=this.retireL[i];if(right!==left)right[i]+=this.retireR[i];}this.retireL.fill(0);this.retireR.fill(0);this.hasRetired=false;}
      if(this.hasParticleRetired){const lane=outputs[1]??output,l=lane[0],r=lane[1]??l;for(let i=0;i<Math.min(128,l.length);i++){l[i]+=this.particleRetireL[i];if(r!==l)r[i]+=this.particleRetireR[i];}this.particleRetireL.fill(0);this.particleRetireR.fill(0);this.hasParticleRetired=false;}
      if(this.hasKeyboardRetired){const lane=outputs[2]??output,l=lane[0],r=lane[1]??l;for(let i=0;i<Math.min(128,l.length);i++){l[i]+=this.keyboardRetireL[i];if(r!==l)r[i]+=this.keyboardRetireR[i];}this.keyboardRetireL.fill(0);this.keyboardRetireR.fill(0);this.hasKeyboardRetired=false;}
      if(this.slotEnd===0)return this.running;
      this.metrics.activeBlocks++;
      const now = frameNow();
      for (let i = 0; i < this.slotEnd; i++) {
        const s = this.slots[i]; if (!s || s.start >= now + left.length) continue;
        const offset = Math.max(0, s.start - now),laneOutput=s.lane>0&&outputs[s.lane]?.[0]?outputs[s.lane]:output;
        try {
          if(s.holdClock){
            this.renderHoldClock(/** @type {import('../ts/nodal/nodalVoice').ClockedSlot} */ (s),laneOutput[0],laneOutput[1]??laneOutput[0],now,left.length);
            continue; // a muted/ended reader still owns its one admitted Hold slot
          }
          if(s.holdFadeActive){
            // Apply the exact same frame-domain envelope to old and new.
            // Pre-onset old samples remain FULL amplitude; a second quantum
            // carries the remaining fade only if the attack began off-grid.
            this.fadeL.fill(0);this.fadeR.fill(0);
            this.renderPlaced(s,this.fadeL,this.fadeR,offset,left.length-offset,false);
            const dstL=laneOutput[0],dstR=laneOutput[1]??dstL;
            for(let k=0;k<left.length;k++){
              const frame=now+k,ix=frame-s.holdFadeOrigin;
              const f=Math.max(0,Math.min(1,(frame-s.holdFadeAt)/127));
              const oldGain=frame<s.holdFadeAt?1:1-f;
              const newGain=frame<s.holdFadeAt?0:f;
              const priorL=ix>=0&&ix<s.holdFadeFrames?s.holdOldL[ix]:0;
              const priorR=ix>=0&&ix<s.holdFadeFrames?s.holdOldR[ix]:0;
              dstL[k]+=priorL*oldGain+this.fadeL[k]*newGain;
              if(dstR!==dstL)dstR[k]+=priorR*oldGain+this.fadeR[k]*newGain;
            }
            if(now+left.length>s.holdFadeAt+127)s.holdFadeActive=false;
          }else this.renderPlaced(s,laneOutput[0],laneOutput[1]??laneOutput[0],offset,left.length-offset,true);
          if(!s.rendered){s.rendered=true;this.metrics.renderStarted++;}this.metrics.renderedVoiceFrames+=left.length-offset;
          if(s.releaseAtFrame!==null&&now+left.length>=s.releaseAtFrame){s.releaseAtFrame=null;s.voice.noteOff();}
        }
        catch (error) { s.voice.noteOff(); this.port.postMessage({type: 'error', id: s.id, message: String(error.message)}); this.finish(i); continue; }
        // LCR-3A recovery: finish() clears s.voice and s.plan. A naturally
        // completed voice must not enter the post-render tail-reclaim checks.
        // Otherwise s.plan.kernelVersion throws inside process() and can
        // permanently terminate the Nodal AudioWorklet processor.
        if(s.voice.ended){this.finish(i);continue;}
        if(!s.pcmPoc&&s.plan.kernelVersion==='coupled-modal-v2'&&s.voice.dryEnded&&s.plan.tailSec>0&&s.cost===s.plan.cost&&(s.plan.tailCost??s.plan.cost*this.tailScale)<s.cost){
          const cost=s.plan.tailCost??s.plan.cost*this.tailScale;this.cost+=cost-s.cost;s.cost=cost;
          this.port.postMessage({type:'cost',id:s.id,cost});
        }
        // LCR-3A: a real, released, dry-ended v2 modal tail may surrender its
        // physical slot ONLY at hard local capacity pressure. The measurement
        // is the actual post-filter per-voice PCM peak, never abstract cost.
        // At least 20ms (never fewer than 8 render quanta) + -90dBFS peak.
        // Worklet finish emits 'ended'; host ticket is released only on receipt.
        if(!s.pcmPoc&&s.plan.kernelVersion==='coupled-modal-v2' && s.plan.tailSec>0 &&
           s.voice.released && s.voice.dryEnded && Number.isFinite(s.voice.tailPeak) &&
           /** @type {number} */ (s.voice.tailPeak) <= 0.0000316227766016838) {
          s.quietTailBlocks=(s.quietTailBlocks||0)+1;
        } else s.quietTailBlocks=0;
        if(s.quietTailBlocks>=this.quietTailMinimumBlocks && (this.cost>=this.maxCost-1e-9 || this.slots.every(Boolean) ||
           (this.reclaimUntil>=frameNow() && this.reclaimNeed>0 && this.cost+this.reclaimNeed>this.maxCost+1e-9))){
          this.retire(i);
        }
      }
      return this.running;
    }
    /**
     * Sets the pan of a slot from the lane it follows; a playing voice glides there within 128 frames.
     * @param {import('../ts/nodal/nodalVoice').VoiceSlot} s
     * @param {boolean} initial jump, the voice has not sounded yet
     */
    place(s,initial){
      const clean=(/** @type {number} */ x)=>Number.isFinite(x)?Math.max(-1,Math.min(1,x)):0;
      const state=this.placementState;
      const pan=clean(clean(state[/** @type {string} */ (s.mixLane)])+((s.mixLane==='particle'&&s.agentIndex!==null)?clean(state['particle:'+s.agentIndex]):0));
      // WebAudio stereo-to-stereo equal-power law. Centre is an exact bypass.
      const angle=(pan<=0?pan+1:pan)*Math.PI*.5;
      const a=pan===0?1:pan<=0?1:Math.cos(angle),b=pan===0?0:pan<=0?Math.cos(angle):0;
      const c=pan===0?0:pan<=0?0:Math.sin(angle),d=pan===0?1:pan<=0?Math.sin(angle):1;
      s.panA=a;s.panB=b;s.panC=c;s.panD=d;
      if(initial){s.curA=a;s.curB=b;s.curC=c;s.curD=d;s.panRamp=0}else s.panRamp=128;
    }
    /** One stretch of a voice: phaser, recording, pan; in this order. */
    renderPlaced(/** @type {import('../ts/nodal/nodalVoice').VoiceSlot} */ s,/** @type {Float32Array} */ left,/** @type {Float32Array} */ right,offset=0,count=128,add=false){
      const centered=!s.panRamp&&s.panA===1&&s.panB===0&&s.panC===0&&s.panD===1;
      if(!s.g3&&centered&&(!s.nodalColorEnabled||
          (Math.abs(s.nodalColorTarget-.5)<1e-5&&Math.abs(s.nodalColorCurrent-.5)<1e-5))){
        // Full neutral and disabled remain byte-for-byte dry DSP/PCM bypass.
        // Clean the 16-state phase memory only on an active→dry transition.
        if(!s.nodalPhaseClean){s.nodalPhaseState.fill(0);s.nodalPhaseClean=true;}
        s.voice.process(left,right,offset,count,add);return}
      // One shared scratch pair per processor, reused serially by all voices.
      // For G3, capture the genuine per-voice DSP signal BEFORE pan and FX.
      // Offset-aware recording excludes pre-onset zeros from mid-quantum starts.
      const l=this.panL,r=this.panR;s.voice.process(l,r,offset,count,false);
      if(s.nodalColorEnabled){
        // PHASER01: four phase-only AP stages per stereo channel. X sweeps
        // spectral nulls by dry/wet phase interference, not an EQ shelf.
        // Frequency lookup only twice per audio block; coefficients interpolate
        // through each quantum. No trig, allocations, PCM renders or routing.
        const smooth=this.nodalColorSmoothing,table=this.nodalPhaseCoefficients;
        const m=s.nodalPhaseState,target=s.nodalColorTarget;
        let cur=s.nodalColorCurrent;
        const next=target+(cur-target)*(count===128?this.nodalPhaseBlockDecay:this.nodalPhasePartialDecay[count]);
        const a=Math.max(0,Math.min(128,cur*128)),b=Math.max(0,Math.min(128,next*128));
        const ja=Math.min(127,a|0),jb=Math.min(127,b|0),fa=a-ja,fb=b-jb,ia=ja*4,ib=jb*4;
        let c0=table[ia]+(table[ia+4]-table[ia])*fa,
            c1=table[ia+1]+(table[ia+5]-table[ia+1])*fa,
            c2=table[ia+2]+(table[ia+6]-table[ia+2])*fa,
            c3=table[ia+3]+(table[ia+7]-table[ia+3])*fa;
        const d0=(table[ib]+(table[ib+4]-table[ib])*fb-c0)/count,
              d1=(table[ib+1]+(table[ib+5]-table[ib+1])*fb-c1)/count,
              d2=(table[ib+2]+(table[ib+6]-table[ib+2])*fb-c2)/count,
              d3=(table[ib+3]+(table[ib+7]-table[ib+3])*fb-c3)/count;
        let xl0=m[0],xl1=m[1],xl2=m[2],xl3=m[3],yl0=m[4],yl1=m[5],yl2=m[6],yl3=m[7];
        let xr0=m[8],xr1=m[9],xr2=m[10],xr3=m[11],yr0=m[12],yr1=m[13],yr2=m[14],yr3=m[15];
        for(let i=offset,end=offset+count;i<end;i++){
          cur+=(target-cur)*smooth;
          c0+=d0;c1+=d1;c2+=d2;c3+=d3;
          let wl=l[i],wr=r[i];const dryL=wl,dryR=wr;
          let v=c0*wl+xl0-c0*yl0;xl0=wl;yl0=v;wl=v;
          v=c1*wl+xl1-c1*yl1;xl1=wl;yl1=v;wl=v;
          v=c2*wl+xl2-c2*yl2;xl2=wl;yl2=v;wl=v;
          v=c3*wl+xl3-c3*yl3;xl3=wl;yl3=v;wl=v;
          v=c0*wr+xr0-c0*yr0;xr0=wr;yr0=v;wr=v;
          v=c1*wr+xr1-c1*yr1;xr1=wr;yr1=v;wr=v;
          v=c2*wr+xr2-c2*yr2;xr2=wr;yr2=v;wr=v;
          v=c3*wr+xr3-c3*yr3;xr3=wr;yr3=v;wr=v;
          const q=cur-.5,wet=q<0?-q:q;
          l[i]=dryL+(wl-dryL)*wet;r[i]=dryR+(wr-dryR)*wet;
        }
        m[0]=xl0;m[1]=xl1;m[2]=xl2;m[3]=xl3;m[4]=yl0;m[5]=yl1;m[6]=yl2;m[7]=yl3;
        m[8]=xr0;m[9]=xr1;m[10]=xr2;m[11]=xr3;m[12]=yr0;m[13]=yr1;m[14]=yr2;m[15]=yr3;
        s.nodalColorCurrent=cur;s.nodalPhaseClean=false;
        if(target===.5&&Math.abs(cur-.5)<1e-5){s.nodalColorCurrent=.5;m.fill(0);s.nodalPhaseClean=true;}
      }
      if(s.g3&&!s.g3.invalid){
        const c=s.g3,next=c.frames+count;
        if(next>c.left.length)c.invalid=true;
        else{
          for(let i=offset,j=c.frames;i<offset+count;i++,j++){
            const vl=l[i],vr=r[i];if(!Number.isFinite(vl)||!Number.isFinite(vr)){c.invalid=true;break;}
            c.left[j]=vl;c.right[j]=vr;
          }
          if(!c.invalid)c.frames=next;
        }
      }
      if(centered){
        for(let i=offset;i<offset+count;i++){
          if(add){left[i]+=l[i];if(right!==left)right[i]+=r[i];}
          else{left[i]=l[i];if(right!==left)right[i]=r[i];}
        }
        return;
      }
      // The slot is a plain record; no control message interleaves this loop.
      // Preserve each coefficient operation, committing the same final state.
      let panRamp=s.panRamp,curA=s.curA,curB=s.curB,curC=s.curC,curD=s.curD;
      const ramping=panRamp>0,panA=s.panA,panB=s.panB,panC=s.panC,panD=s.panD;
      for(let i=offset;i<offset+count;i++){
        if(panRamp>0){const n=panRamp--;curA+=(panA-curA)/n;curB+=(panB-curB)/n;curC+=(panC-curC)/n;curD+=(panD-curD)/n}
        const a=l[i]*curA+r[i]*curB,b=l[i]*curC+r[i]*curD;
        if(add){left[i]+=a;right[i]+=b}else{left[i]=a;right[i]=b}
      }
      if(ramping){s.curA=curA;s.curB=curB;s.curC=curC;s.curD=curD;s.panRamp=panRamp;}
    }
    /** Ends a voice with a fade of 128 frames, which plays after its slot is free. */
    retire(/** @type {number} */ index) {
      const s=this.slots[index];if(!s)return;if(s.g3)s.g3.invalid=true;this.fadeL.fill(0);this.fadeR.fill(0);this.renderPlaced(s,this.fadeL,this.fadeR,0,128,false);
      const particle=this.separateLanes&&s.lane===1,keyboard=this.separateKeyboard&&s.lane===2,l=particle?this.particleRetireL:keyboard?this.keyboardRetireL:this.retireL,r=particle?this.particleRetireR:keyboard?this.keyboardRetireR:this.retireR;
      for(let i=0;i<128;i++){const gain=(1-i/127);l[i]+=this.fadeL[i]*gain;r[i]+=this.fadeR[i]*gain;}if(particle)this.hasParticleRetired=true;else if(keyboard)this.hasKeyboardRetired=true;else this.hasRetired=true;this.finish(index);
    }
    reject(/** @type {string} */ id,/** @type {string} */ reason){this.metrics.rejected++;this.rejectReasons[reason]=(this.rejectReasons[reason]??0)+1;this.port.postMessage({type:'rejected',id,reason});}
    /** Frees a slot and tells the player. */
    finish(/** @type {number} */ index) { const s = /** @type {import('../ts/nodal/nodalVoice').NodalVoiceRecord | null} */ (this.slots[index]); if (!s) return;
      // Final bounded transfer, never a copy or allocation per audio quantum.
      if(s.g3){const c=s.g3;s.g3=null;
        if(!c.invalid&&c.frames>=128){
          this.g3Captures++;
          this.port.postMessage({type:'pcm-g3-captured',token:c.token,planId:c.planId,
            frames:c.frames,sampleRate:rate,left:c.left,right:c.right},[c.left.buffer,c.right.buffer]);
        }else{this.g3Aborts++;this.port.postMessage({type:'pcm-g3-failed',token:c.token,reason:'Incomplete or invalid live DSP capture'});}
      }
      this.cost -= s.cost;this.metrics.ended++;s.holdClock=null;s.holdFadeActive=false;s.releaseAtFrame=null; if(s.pooled)s.pooled.busy=false; this.slots[index] = null;if(index===this.slotEnd-1)while(this.slotEnd>0&&this.slots[this.slotEnd-1]===null)this.slotEnd--;if(this.slotEnd===0)this.cost=0; this.port.postMessage({type: 'ended', id: s.id}); s.voice=null;s.plan=null;s.pooled=null; }
  }
  /* C2-0C TEST-ONLY: raw post-render keyboard lane PCM, per audio frame. */
  const __c20cNativeProcess=NodalProcessor.prototype.process;
  NodalProcessor.prototype.process=function(inputs,outputs,parameters){
    const alive=/** @type {any} */ (__c20cNativeProcess).call(this,inputs,outputs,parameters);
    const c=/** @type {import('../ts/nodal/nodalVoice').TestRecorder | null | undefined} */ (this.__c20c);
    if(!c?.enabled||!outputs?.length)return alive;
    const lane=outputs[2]??outputs[0],left=lane?.[0],right=lane?.[1]??left;
    if(!left)return alive;
    let now=frameNow();
    for(let i=0;i<left.length&&c.frames<c.limit;i++){
      if(c.pos===0)c.frame=now+i;
      c.l[c.pos]=left[i];c.r[c.pos]=right[i];c.pos++;c.frames++;
      if(c.pos===c.l.length){
        const l=c.l,r=c.r;
        this.port.postMessage({type:'c2-nodal-audio',frame:c.frame,rate,left:l,right:r},[l.buffer,r.buffer]);
        c.l=new Float32Array(2048);c.r=new Float32Array(2048);c.pos=0;
      }
    }
    return alive;
  };
  register('xensonar-nodal-instrument-v1', NodalProcessor);
}
// One main-side decision owns local DSP headroom and one physical ticket.
// The processor retains its independent final cap. No retry or tail eviction.
