/* MYZEL G live bridge: the twelve ORIGINAL resident organ names drive a
   history of at most three serial processors; later residents remain pitches.
   No ball events allocate AudioNodes, schedule struck voices or queue notes. */
function myzelGClamp(x,lo=0,hi=1){return Math.max(lo,Math.min(hi,Number.isFinite(x)?x:lo));}
const MYZEL_G_ORGANS=Object.freeze({resonator:'resonator',formant_filter:'formant_filter',spectral_tilt:'spectral_tilt',
  wavefolder:'wavefolder',sub_harmonic:'sub_harmonic',shimmer_delay:'shimmer_delay',comb_filter:'comb_filter',
  grain_blur:'grain_blur',drive:'drive',chorus:'chorus',bitcrusher:'bitcrusher'});
// NODAL-GATE-01: the gate's sound. A sweep asked for before the engine exists waits (briefly) for its creation.
let myzelGLive=/** @type {import('../ts/live/myzelSound').MyzelEngine | null} */ (null),myzelGGatePending=/** @type {{ hold: number; ramp: number; at: number } | null} */ (null);
function myzelGGateApply(/** @type {import('../ts/live/myzelSound').MyzelEngine} */ g,/** @type {number} */ hold,/** @type {number} */ ramp){
  const /** @type {AudioParam} */ f=g.gateLp.frequency,t=g.ctx.currentTime;
  f.cancelScheduledValues(t);f.setValueAtTime(180,t);if(hold>0)f.setValueAtTime(180,t+hold);
  f.exponentialRampToValueAtTime(g.ctx.sampleRate/2,t+hold+ramp);
}
/* NODAL-GATE-02: the closing gate's sound, laid on the movement of the gate so that it "runs together" with it (times for the 3.8 s closing, scaled with `total`):
   0 - 0.5 s hardly anything (the mandala is growing), 0.5 - 1.5 s the high end goes (9 kHz to 2.6 kHz), 1.5 - 2.5 s (the halves slide in) 2.6 kHz to 650 Hz, 2.5 - 3.2 s to 230 Hz;
   from 2.7 s the level fades to zero, gone exactly when the centre closes (3.7 s). Starts slightly ahead of ctx.currentTime (it is behind the render position, a ramp "now" would jump). */
function myzelGGateClose(total=3.8){
  const g=myzelGLive;if(!g||g.disposed)return false;
  const k=total/3.8,/** @type {AudioParam} */ f=g.gateLp.frequency,t=g.ctx.currentTime+.03,ny=g.ctx.sampleRate/2,v=Math.max(180,Math.min(ny,f.value));
  f.cancelScheduledValues(t);f.setValueAtTime(v,t);
  let last=v;
  for(const [at,hz] of [[.5,9000],[1.5,2600],[2.5,650],[3.2,230],[3.7,150]]){const target=Math.min(last,hz);f.exponentialRampToValueAtTime(Math.max(100,target),t+at*k);last=target;}
  if(g.gateGain){const /** @type {AudioParam} */ a=g.gateGain.gain;a.cancelScheduledValues(t);a.setValueAtTime(1,t+2.7*k);a.linearRampToValueAtTime(0,t+3.7*k);}
  return true;
}
/* NODAL-GATE-03: closing again while the gate is still opening: the gate "goes mad". The low-pass jumps between muffled and bright, the level stutters (short gaps, 5 ms edges),
   at the end it drops to dull and silent. Times in seconds for total=2.4 (scaled with `total`); the table is fixed (no random), so it can be tested and tuned. */
const __myzelGlitchLp=[[0,1800],[.12,9000],[.2,400],[.3,5200],[.42,260],[.5,7000],[.66,600],[.8,3000],[.9,220],[1.1,8000],[1.2,500],[1.4,2400],[1.55,180],[1.7,4000],[1.85,300],[2,200]];
const __myzelGlitchGaps=[[.2,.26],[.42,.5],[.9,1],[1.2,1.28],[1.55,1.7],[1.85,1.9]];
function myzelGGateGlitch(total=2.4){
  const g=myzelGLive;if(!g||g.disposed)return false;
  const k=total/2.4,/** @type {AudioParam} */ f=g.gateLp.frequency,t=g.ctx.currentTime+.03,ny=g.ctx.sampleRate/2;
  f.cancelScheduledValues(t);f.setValueAtTime(Math.max(180,Math.min(ny,f.value)),t);
  for(const [at,hz] of __myzelGlitchLp)f.setValueAtTime(Math.min(ny,hz),t+.01+at*k);
  if(g.gateGain){const /** @type {AudioParam} */ a=g.gateGain.gain;a.cancelScheduledValues(t);a.setValueAtTime(1,t);
    for(const [s,e] of __myzelGlitchGaps){a.setValueAtTime(1,t+s*k-.005);a.linearRampToValueAtTime(0,t+s*k);a.setValueAtTime(0,t+e*k-.005);a.linearRampToValueAtTime(1,t+e*k);}
    a.setValueAtTime(1,t+2*k);a.linearRampToValueAtTime(0,t+2.3*k);}
  return true;
}
function myzelGGateSweep(hold=0,ramp=3.4){
  if(myzelGLive&&!myzelGLive.disposed){myzelGGateApply(myzelGLive,hold,ramp);myzelGGatePending=null;return;}
  myzelGGatePending={hold,ramp,at:performance.now()};
}
function myzelGCreate(/** @type {BaseAudioContext} */ ctx,/** @type {{ __myzelG?: import('../ts/live/myzelSound').MyzelEngine; [own: string]: any }} */ refs,/** @type {AudioNode} */ destination){
  if(refs.__myzelG?.ctx===ctx&&!refs.__myzelG.disposed)return refs;
  refs.__myzelG?.dispose();
  const nodes=/** @type {AudioNode[]} */ ([]),sources=/** @type {AudioScheduledSourceNode[]} */ ([]);
  const own=/** @template {AudioNode} Node @param {Node} n */ n=>(nodes.push(n),n);
  const gain=v=>{let n=own(ctx.createGain());n.gain.value=v;return n;};
  const osc=(type)=>{let n=own(ctx.createOscillator());n.type=type;sources.push(n);return n;};
  const output=gain(0), hp=own(ctx.createBiquadFilter()), compressor=own(ctx.createDynamicsCompressor());
  hp.type='highpass';hp.frequency.value=32;compressor.threshold.value=-12;compressor.knee.value=12;
  compressor.ratio.value=3.1;compressor.attack.value=.008;compressor.release.value=.18;
  // NODAL-GATE-01: gate low-pass. At Nyquist a Web Audio low-pass is exactly H(z)=1 (spec), so the open gate is transparent;
  // only an opening gate sweeps it from muffled to full (myzelGGateSweep).
  const gateLp=own(ctx.createBiquadFilter());gateLp.type='lowpass';gateLp.Q.value=1.1;gateLp.frequency.value=ctx.sampleRate/2;
  // NODAL-GATE-02: a unity gain after the low-pass (x1 is bit-exact) lets the closing gate fade the sound out exactly when the centre of the gate closes.
  const gateGain=gain(1);
  output.connect(gateLp);gateLp.connect(gateGain);gateGain.connect(hp);hp.connect(compressor);compressor.connect(destination);
  // Fixed audible fallback for browsers where loading any AudioWorklet fails.
  const fallbackGain=gain(.54),fallFilter=own(ctx.createBiquadFilter());
  fallFilter.type='lowpass';fallFilter.frequency.value=1900;fallFilter.Q.value=.64;
  fallbackGain.connect(fallFilter);fallFilter.connect(output);
  const voices=/** @type {import('../ts/live/myzelSound').FallbackVoice[]} */ ([['triangle',1,0],['triangle',1,0],['triangle',1,0],['sine',1,0]].map(([type,ratio,level])=>{
    const oscillator=osc(type),amp=gain(level);oscillator.connect(amp);amp.connect(fallbackGain);return {type,oscillator,amp,ratio};
  }));
  /** @type {import('../ts/live/myzelSound').MyzelEngine} */
  const engine={ctx,output,gateLp,gateGain,fallFilter,fallbackGain,voices,nodes,sources,disposed:false,
    history:[],candidate:null,candidateSince:0,lastUpdate:ctx.currentTime,lastMessage:-Infinity,
    /** @type {any} */ worklet:null,lastControls:null,error:null,active:false,
    fallbackRunning:true,fallbackParkTimer:/** @type {number | null} */ (null),fallbackWake:/** @type {(() => void) | null} */ (null),workletFailed:false,
    // Reuse fixed target arrays even while the fallback is parked: a processor
    // fault can rehydrate the correct current pitch and gain without a UI event.
    fallbackPitches:[0,0,0,0],fallbackLevels:[0,0,0,0],
    clearFallbackPark(){
      if(this.fallbackParkTimer!==null){clearTimeout(this.fallbackParkTimer);this.fallbackParkTimer=null;}
      if(this.fallbackWake){ctx.removeEventListener?.('statechange',this.fallbackWake);this.fallbackWake=null;}
    },
    parkFallback(){
      if(this.disposed||this.workletFailed||!this.fallbackRunning||this.fallbackParkTimer!==null||this.fallbackWake)return;
      // At 550 ms of *AudioContext time* the prior 70 ms gain ramp has
      // settled to <0.04%. A backgrounded/suspended context must not retire
      // its fallback early merely because wall-clock time has advanced.
      const retireAt=ctx.currentTime+.55;
      const retire=()=>{
        this.fallbackParkTimer=null;
        if(this.disposed||this.workletFailed||!this.fallbackRunning)return;
        if(ctx.state!=='running'){
          this.fallbackWake=()=>{
            if(ctx.state!=='running')return;
            ctx.removeEventListener?.('statechange',/** @type {() => void} */ (this.fallbackWake));this.fallbackWake=null;
            this.fallbackParkTimer=setTimeout(retire,Math.max(20,(retireAt-ctx.currentTime)*1000));
          };
          ctx.addEventListener?.('statechange',this.fallbackWake);
          return;
        }
        if(ctx.currentTime<retireAt){
          this.fallbackParkTimer=setTimeout(retire,Math.max(20,(retireAt-ctx.currentTime)*1000));
          return;
        }
        for(const v of this.voices){
          const oscillator=v.oscillator,amp=v.amp;
          if(!oscillator||!amp)continue;
          try{oscillator.stop()}catch{}
          try{oscillator.disconnect()}catch{}
          try{amp.disconnect()}catch{}
          const si=sources.indexOf(oscillator);if(si>=0)sources.splice(si,1);
          for(const n of [oscillator,amp]){const ni=nodes.indexOf(n);if(ni>=0)nodes.splice(ni,1);}
          v.oscillator=null;v.amp=null;
        }
        this.fallbackRunning=false;
      };
      this.fallbackParkTimer=setTimeout(retire,550);
    },
    restoreFallback(){
      this.clearFallbackPark();
      if(this.disposed)return;
      if(!this.fallbackRunning){
        for(let i=0;i<this.voices.length;i++){
          const v=this.voices[i],oscillator=osc(v.type),amp=gain(0);
          oscillator.connect(amp);amp.connect(fallbackGain);
          oscillator.frequency.value=this.fallbackPitches[i]||220;
          amp.gain.value=this.fallbackLevels[i]||0;
          v.oscillator=oscillator;v.amp=amp;oscillator.start();
        }
        this.fallbackRunning=true;
      }
      this.fallbackGain.gain.setTargetAtTime(.65,ctx.currentTime,.075);
    },
    dispose(seconds=0){
      if(this.disposed)return;this.disposed=true;if(myzelGLive===this)myzelGLive=null;
      this.clearFallbackPark();
      const now=ctx.currentTime,fade=ctx.state==='running'?seconds:0;
      if(fade>0)try{output.gain.cancelScheduledValues(now);output.gain.setTargetAtTime(0,now,.06)}catch{}
      for(const x of sources)try{x.stop(now+fade)}catch{}
      const detach=()=>{try{this.worklet?.port.postMessage({type:'dispose'});this.worklet?.port.close()}catch{}for(const n of nodes)try{n.disconnect()}catch{}};
      if(fade>0)setTimeout(detach,Math.ceil(fade*1000)+8);else detach();
    }};
  refs.__myzelG=engine;myzelGLive=engine;
  if(myzelGGatePending&&performance.now()-myzelGGatePending.at<4000)myzelGGateApply(engine,myzelGGatePending.hold,myzelGGatePending.ramp);
  myzelGGatePending=null;
  for(const v of voices)/** @type {OscillatorNode} */ (v.oscillator).start();
  engine.ready=myzelGPrepareWorklet(engine).catch(err=>{
    engine.error=String(err?.message??err);console.warn('[myzel-g2] AudioWorklet fallback:',engine.error);return false;
  });
  return refs;
}
function myzelGGesture(/** @type {import('../ts/live/myzelSound').MyzelEngine} */ engine, /** @type {import('../ts/live/myzelSound').FieldSnapshot} */ s, /** @type {number} */ now, /** @type {number} */ dt, /** @type {boolean | undefined} */ couplingEnabled, /** @type {import('../ts/live/myzelSound').SpatialFrame} */ frame, decay=.72) {
  const c=myzelGClamp, memoryScale=.3+c(decay)*1.2;
  frame=frame||myzelGSpatialFrame(s,220);
  const fallbackType=s.myzelNearestIsCustomResident?null:(s.myzelNearestModuleTypes||[]).find(t=>MYZEL_G_ORGANS[t]);
  const fallback={id:s.nearestNodeId??s.nearestNodeLabel,type:fallbackType,frequency:s.nearestNodeFreq,
    weight:c(1-(s.ballToNearestNodeNormDist??1))*.72+c(s.myzelNearestAuraStrength)*.28,amount:.85,x:.5,y:.5,memory:1.7,coupling:0};
  const hasSpatial=Array.isArray(s.myzelAudioNodes);
  const candidates=hasSpatial?frame.organs:(fallbackType?[fallback]:[]);
  const newest=engine.history.at(-1),best=candidates[0];
  const current=candidates.find(n=>n.id===newest?.key);
  const candidate=current&&best?.id!==current.id&&best.weight<current.weight*1.16?current:best;
  const contact=couplingEnabled?c(candidate?.weight??(hasSpatial?0:fallback.weight)):0;
  if(!couplingEnabled){engine.history.length=0;engine.candidate=null;return {stages:[],contact:0};}
  if(candidate?.id&&MYZEL_G_ORGANS[/** @type {string} */ (candidate.type)]&&contact>.12){
    if(newest?.key===candidate.id){Object.assign(newest,candidate,{key:candidate.id,touched:now,power:contact});engine.candidate=null;}
    else if(engine.candidate!==candidate.id){engine.candidate=candidate.id;engine.candidateSince=now;}
    else if(now-engine.candidateSince>=(engine.history.length?.105:0)){
      engine.history=engine.history.filter(n=>n.key!==candidate.id);
      engine.history.push(/** @type {import('../ts/live/myzelSound').OrganContact} */ ({...candidate,key:candidate.id,touched:now,power:contact}));
      engine.history=engine.history.slice(-3);engine.candidate=null;
    }
  }else engine.candidate=null;
  // Deleted or muted original organs leave the audible route by the same crossfade.
  if(hasSpatial)engine.history=engine.history.filter(h=>{const node=/** @type {import('../ts/live/myzelSound').FieldNode[]} */ (s.myzelAudioNodes).find(n=>String(n.id)===h.key);return node&&!node.muted&&!node.isCustomResident;});
  // Old organs follow live node edits as well; drag does not recreate their DSP state.
  for(const h of engine.history){const node=(s.myzelAudioNodes||[]).find(n=>String(n.id)===h.key);
    if(node){h.type=node.config?.modules?.[0]?.type??h.type;h.frequency=node.frequency;h.x=c(node.x/(s.myzelAudioWidth||1000));h.y=c(node.y/(s.myzelAudioHeight||600));
      h.memory=.28+h.y*2.8;h.amount=c(node.config?.modules?.[0]?.intensity??h.amount);}}
  engine.history=engine.history.filter(n=>now-n.touched<Math.max(.9,(n.memory??1.7)*memoryScale*2.5)).slice(-3);
  const stages=engine.history.map(/** @returns {import('../ts/live/myzelSound').MyzelStage} */ n=>{
    const age=Math.max(0,now-n.touched),tail=(n.memory??1.7)*memoryScale;
    const weight=Math.exp(-age/tail)*c(n.power);
    return {id:n.key,type:n.type,frequency:c(n.frequency,35,8000),strength:c(weight*(.45+c(n.amount)*.5)),
      x:n.x,y:n.y,memory:tail,coupling:frame.density};
  });
  return {stages,contact};
}
function myzelGUpdate(/** @type {BaseAudioContext} */ ctx,/** @type {{ __myzelG?: import('../ts/live/myzelSound').MyzelEngine; [own: string]: any }} */ refs,/** @type {import('../ts/live/myzelSound').MyzelRequest} */ request){
  const g=refs.__myzelG;if(!g||g.ctx!==ctx||g.disposed)return;
  const now=ctx.currentTime,c=myzelGClamp,dt=c(now-g.lastUpdate,0,.25);g.lastUpdate=now;
  const active=!!(request.enabled&&request.mode==='installation'&&request.audible!==false);
  const set=(/** @type {AudioParam} */ param,/** @type {number} */ value,seconds=.08)=>param.setTargetAtTime(value,now,seconds);
  if(!active){
    if(g.active){g.active=false;set(g.output.gain,0,.06);g.history.length=0;g.candidate=null;g.gestureEnergy=0;
      g.ballToneState={};g.lastControls={active:0,rootLevel:0,ballLevel:0,nodeLevel:0,ballToneLevel:0,ballToneHz:0,ballToneGate:0,webLevel:0,stages:[]};g.worklet?.port.postMessage(g.lastControls);}
    refs.activeNodeKey=null;refs.activeNodeLabel=null;refs.activeNodeFreq=0;
    // OFF owns a finite fade, then no sources, worklet or native fallback.
    // A later activation creates a fresh private graph; loader preparation is
    // still shared, so no module re-registration is needed.
    g.dispose(.4);return;
  }
  // Gate before spatial work. Only the freshest snapshot is used; no catch-up queue.
  if(now-g.lastMessage<.03&&g.active)return;
  const reset=!g.active;if(reset){g.active=true;g.previousContact=0;g.gestureEnergy=0;}
  const s=request.snapshot||{},mix=request.mix||{},root=c(request.rootHz,35,8000);
  // MYZEL-COSMOS-01: the constellation's own sound world, recomputed only when
  // the layout changes. Constellation Web (mix.webLevel) is how much of it is
  // heard: web voices, node-tone timbre, widened colour. 0 = the G2 sound.
  const cosmos=myzelGConstellation(s),webLevel=cosmos?c(mix.webLevel??.7):0,cosmosAmount=c(webLevel/.7);
  const frame=myzelGSpatialFrame(s,root,cosmosAmount);
  const rootLevel=c(mix.rootLevel??.62),ballLevel=c(mix.ballLevel??.34),nodeLevel=c(mix.nodeLevel??.78),ballToneLevel=c(mix.ballToneLevel??1);
  const ballTone=__NodalBallGrid.control(s,mix,g.ballToneState??(g.ballToneState={}),now);
  const {stages,contact}=myzelGGesture(g,s,now,dt,request.couplingEnabled,frame,c(mix.decay??.72));
  const motion=c((s.myceliumBallSpeed??0)/13),delta=Math.max(0,contact-(g.previousContact??0));g.previousContact=contact;
  const step=Math.max(.03,now-(g.lastMessage>0?g.lastMessage:now-.03));
  const gestureGoal=c(motion*.85+delta*3.5);
  g.gestureEnergy=gestureGoal+(/** @type {number} */ (g.gestureEnergy)-gestureGoal)*Math.exp(-step/(.18+frame.retention*.8));
  const tone=frame.tone,neighbour=frame.neighbour;
  const hasSpatial=Array.isArray(s.myzelAudioNodes);
  const presence=request.couplingEnabled?c(tone?.weight??(hasSpatial?0:contact)):0;
  const frequency=c(tone?.frequency??(hasSpatial?root:s.nearestNodeFreq??root),35,8000);
  const neighbourFrequency=c(neighbour?.frequency??frequency,35,8000);
  const level=((rootLevel+ballLevel)*ballToneLevel+nodeLevel+webLevel)>0?.72:0;
  if(cosmos&&webLevel>0)for(const stage of stages){const partners=cosmos.partners.get(stage.id);if(partners){stage.partnerA=partners[0];stage.partnerB=partners[1]??0;}}
  const controls={active:1,reset,root,frequency,neighbourFrequency,presence,
    neighbour:request.couplingEnabled?c(neighbour?.weight??0):0,motion,
    brightness:c(s.myzelLocalBrightness??.5),tension:c(s.myzelRelationTension??s.constellationTension??0),
    body:c(s.myzelLocalBody??.6),roughness:c(s.myzelLocalRoughness??0),pan:c((s.cursorNormalizedX??.5)*2-1,-.8,.8),
    rootLevel,ballLevel,nodeLevel,ballToneLevel,ballToneHz:ballTone.hz,ballToneGate:ballTone.gate,level,gesture:c(g.gestureEnergy),stages,
    density:frame.density,spread:frame.spread,hollow:frame.hollow,bloom:frame.bloom,
    openness:frame.openness,retention:frame.retention,
    webLevel,toneMetal:cosmos?cosmos.params.metal*cosmosAmount:0,ballU:c(s.cursorNormalizedX??.5),ballV:myzelGClamp(s.cursorNormalizedY??.5),webCouple:request.couplingEnabled?1:0};
  // The payload travels once per layout (and to every new worklet), not per frame.
  if(cosmos&&(reset||g.webVersion!==cosmos.version||g.webPort!==g.worklet)){controls.web=cosmos.payload;g.webVersion=cosmos.version;g.webPort=g.worklet;}
  else if(!cosmos&&g.webVersion!==-1){controls.web={version:-1,ids:[]};g.webVersion=-1;g.webPort=g.worklet;}
  if(cosmos)__myzelCosmosView={cosmos,at:typeof performance!=='undefined'?performance.now():Date.now(),wall:Date.now()};
  set(g.output.gain,.85,.075);
  const pitches=g.fallbackPitches,levels=g.fallbackLevels;
  pitches[0]=ballTone.hz>0?ballTone.hz:root;pitches[1]=root;pitches[2]=frequency;pitches[3]=neighbourFrequency;
  levels[0]=rootLevel*.05*ballTone.gate*ballToneLevel;levels[1]=ballLevel*(.006+g.gestureEnergy*.08)*ballToneLevel;
  levels[2]=nodeLevel*presence*.08;levels[3]=nodeLevel*c(neighbour?.weight??0)*.04;
  if(g.fallbackRunning){
    set(g.fallFilter.frequency,c(frequency*(2+frame.openness*5),150,8500),.1);
    g.voices.forEach((v,i)=>{set(/** @type {OscillatorNode} */ (v.oscillator).frequency,pitches[i],.065);set(/** @type {GainNode} */ (v.amp).gain,levels[i],.065);});
  }
  g.lastControls=controls;g.worklet?.port.postMessage(controls);g.lastMessage=now;
  refs.activeNodeLabel=s.nearestNodeLabel??null;refs.activeNodeKey=s.nearestNodeId??null;refs.activeNodeFreq=frequency;
}
