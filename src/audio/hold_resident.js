// Control plane only. Each held gesture owns a bounded reusable C11 plan group.
// THUNDER-ONE: Nodal's mechanism for the C11 synths (Entrophon, classic sounds). The first note of a held key is played as
// always; its records go to the C11 worklet together with the gesture's hold clock (the same description Nodal gets) and the
// worklet owns every following step from then on. No READY/GO/FIRE round trips, no main-thread prefix.
const __XenHoldXLivePairExperiment=(()=>{try{return new URLSearchParams(location.search).get('xenHoldXPair')!=='0'}catch{return true}})();
// The slot volume the voice starter really applied to the note a hold session captures (some paths drop it on the way);
// the clock then scales every step relative to that note, so a slot volume is applied exactly once.
function __xenHoldCaptureGain(/** @type {Xen.WaveAttackOptions | null | undefined} */ o){const g=__xenHoldSlotGain([o?.holdSlotGain],0),s=o?.holdSession;if(s&&!s.sealed&&!s.count)s.capturedGain=g;return g}
const __XenHoldResident=(()=>{
 let serial=0;const sessions=/** @type {Map<string, Xen.HoldSession>} */ (new Map()),failed=new Map(),totals={sessionsCreated:0,captures:0,rejections:0,stops:0,active:0,prefixUnderruns:0};
 function disposeListeners(/** @type {Xen.HoldSession} */ s){
  if(!s?.listeners)return;
  for(const [host,listener] of s.listeners)try{host.node?.port?.removeEventListener?.('message',listener)}catch{}
  s.listeners.clear();
 }
 function stop(/** @type {Xen.HoldSession | undefined} */ s){
  if(!s)return;
  totals.stops++;
  disposeListeners(s);
  for(const host of s.hosts)try{host.node?.port?.postMessage({type:'HOLD_STOP',id:s.id})}catch{}
  if(sessions.get(s.key)===s)sessions.delete(s.key);
  s.armed=false;
 }
 const lastRejects=[];
 function reject(/** @type {Xen.HoldSession | null | undefined} */ s,reason='unknown'){if(!s)return;totals.rejections++;
  lastRejects.push({reason:String(reason).slice(0,40),key:s.key,index:s.index,count:s.count,at:Math.round(performance.now())});if(lastRejects.length>8)lastRejects.shift();
  // Prevent failed resident takeovers from retrying every 60 Hz RAF frame.
  // This throttles only preparations; the original Main hold loop still plays.
  // HOLD-RETRY-01: an attack that was only incomplete (a partial refused for a moment) may try again at the gesture's next step;
  // a lasting reason (e.g. the random arpeggio) keeps the 400 ms block.
  if(failed.size>=32&&!failed.has(s.key))failed.delete(failed.keys().next().value);
  failed.set(s.key,{signature:s.signature,gestureStartAtMs:s.gestureStartAtMs,ctx:s.ctx,until:performance.now()+400,pulse:reason==='incomplete'?s.index:Infinity});
  stop(s);s.unsupported=true;}
 function clear(){__XenNodalSurfaces.stopHoldClocks?.();failed.clear();for(const s of [...sessions.values()])stop(s)}
 function session(/** @type {string} */ key,/** @type {Xen.HoldGesture} */ gesture,/** @type {BaseAudioContext} */ ctx,/** @type {number[]} */ pattern,preset,hz,/** @type {import('../ts/live/holdGesture').HoldPitch | null} */ pitchState,/** @type {Xen.LiveParams} */ gradientState,/** @type {number[]} */ slotVolumes,slotMicrotiming){
  if(typeof __XenSynthRegistry!=='undefined'&&__XenSynthRegistry.isDirectProvider(preset)){stop(sessions.get(key));return null;}
  const vols=__xenHoldVolumeVector(slotVolumes,pattern.length),micros=__xenHoldMicroVector(slotMicrotiming,pattern.length);
  __XenNodalSurfaces.syncHoldClock?.(key.startsWith('klaviatur:')?'keyboard':'wave',gesture,pattern,preset,ctx,hz,pitchState,vols,micros);
  // Slot volumes and microtiming are part of the clock (as in Nodal); only Nodal's own dynamics need no C11 plan.
  if(gesture.hpm02NativeNodalDynamics){stop(sessions.get(key));return null;}
  if(gesture.intervalMs<4||!ctx||ctx.state!=='running'||gesture.sustainExtendActive||gesture.sustainExtendLatched){stop(sessions.get(key));return null}
  if(typeof __XenAvalanche!=='undefined')__XenAvalanche.observe(key,gesture,ctx);
  // A prepared bank belongs to the enable/mode settings that encoded it.
  // Reuse the established replacement/STOP barrier when those settings change;
  // the existing main owner preserves the gesture phase until the new bank is ready.
  const signature=[gesture.intervalMs,pattern.join(''),preset,hz,pitchState?.signature??'',gradientState?.waveTimbreGradientEnabled,gradientState?.waveTimbreGradientX,vols.join(','),micros.join(',')].join('|');
  const block=failed.get(key);
  if(block){
   if(block.signature===signature&&block.gestureStartAtMs===gesture.startedAtMs&&block.ctx===ctx&&performance.now()<block.until&&!((gesture.pulseCount??0)>block.pulse))return null;
   failed.delete(key);
  }
  let s=/** @type {Xen.HoldSession | null | undefined} */ (sessions.get(key));
  if(s&&(s.signature!==signature||s.gestureStartAtMs!==gesture.startedAtMs||s.ctx!==ctx)){stop(s);s=null}
  if(!s){
   if(sessions.size>=16)return null;
   s={key,hz,id:++serial,signature,gestureStartAtMs:gesture.startedAtMs,hosts:new Set(),epochs:new Map(),listeners:new Map(),hostCounts:new Map(),armed:false,count:0,
    startFrame:Math.round((ctx.currentTime-(performance.now()-gesture.startedAtMs)/1000)*ctx.sampleRate),
    intervalMs:gesture.intervalMs,pattern,vols,micros,pitchState,index:gesture.pulseCount,ctx};
   sessions.set(key,s);totals.sessionsCreated++;
  }
  if(s.armed&&[...s.hosts].some(h=>!h.canSubmit||s.epochs.get(h)!==h.epoch)){stop(s);return null}
  // Keep the active program and update only its mapping from beats to audio time.
  if (s.sealed && s.clock) {
   const warp = __XenLiveTempo.clockWarp(ctx.sampleRate);
   if ((warp?.v ?? 0) !== (s.clock.warp?.v ?? 0)) {
    s.clock = { ...s.clock, warp };
    for (const host of s.hosts) {
     try { host.node?.port?.postMessage({ type: 'HOLD_WARP', id: s.id, warp }); } catch {}
    }
   }
  }
  return s;
 }
 function handleReply(/** @type {Xen.HoldSession} */ s,/** @type {Xen.CoreHost} */ host,msg){
  if(sessions.get(s.key)!==s||s.unsupported||!s.sealed||!msg||msg.id!==s.id||msg.epoch!==s.epochs.get(host))return;
  // A refused plan or a PCM producer that fell behind: the main loop plays this key again from its next pulse.
  if(msg.type==='HOLD_REJECT'||msg.type==='HOLD_PREFIX_UNDERRUN'){if(msg.type==='HOLD_PREFIX_UNDERRUN')totals.prefixUnderruns++;reject(s,'worklet:'+(msg.reason||msg.type));return}
  if(msg.type==='HOLD_ACTIVE'){totals.active++;if(typeof __XenHoldMod!=='undefined')__XenHoldMod.activate(s);}
 }
 function capture(/** @type {Xen.HoldSession | null | undefined} */ s,/** @type {Xen.CoreHost} */ host,/** @type {Uint32Array} */ record,/** @type {((x: number) => Uint32Array) | null | undefined} */ rebuild){
  if(!s||sessions.get(s.key)!==s||s.unsupported||s.sealed||host.profile!==1||!host.node||!host.canSubmit)return;
  if(s.count>=24){reject(s,'capture-limit');return;}/* ARP-HOLD-01: up to 24 records per gesture (tones + body + up to 16 overtone-arpeggio steps) */
  const port=host.node.port;
  if(typeof port.addEventListener!=='function'){reject(s,'no-port');return;}
  if(!s.listeners.has(host)){
   const listener=event=>handleReply(s,host,event.data);
   port.addEventListener('message',listener);
   s.listeners.set(host,listener);
  }
  const frame=record[3]+record[4]*4294967296;
  const copy=new Uint32Array(record);copy[7]&=~65536;copy[0]&=65535;
  s.hosts.add(host);s.epochs.set(host,host.epoch);
  totals.captures++;
  const slot=s.count++;
  // From the next step on the worklet clock owns this key (the main loop stops at handoffIndex at once).
  if(slot===0){s.index=Math.max(s.index,s.mainIndex??s.index);s.handoffIndex=s.index;s.armed=true;}
  s.hostCounts.set(host,(s.hostCounts.get(host)||0)+1);
  (s.pending??=[]).push({host,epoch:host.epoch,frame,slot,copy,rebuild});
  // All components of the first attack are collected in the same turn.
  if (slot === 0) queueMicrotask(() => submitCapturedAttack(s));
 }

 function submitCapturedAttack(/** @type {Xen.HoldSession} */ session) {
  if (sessions.get(session.key) !== session || session.unsupported) return;

  // Anchor offsets to the earliest scheduled component, independent of capture order.
  let firstFrame = Infinity;
  for (const component of /** @type {import('../ts/live/holdGesture').HoldTone[]} */ (session.pending)) {
   if (component.frame < firstFrame) firstFrame = component.frame;
  }
  session.captureFrame = firstFrame;

  const initialX = __XenHoldXLivePairExperiment ? __XenAvalanche.value(session.key.split(':')[0]) : null;
  session.initialX = Number.isFinite(initialX) && /** @type {number} */ (initialX) >= 0 && /** @type {number} */ (initialX) <= 1 ? initialX : null;
  const { pitchState } = session;
  const attackPitchRatio = pitchState ? pitchState.ratios[(session.index - 1) % pitchState.ratios.length] || 1 : 1;
  const attackGain = /** @type {number} */ (session.capturedGain) > 0 ? /** @type {number} */ (session.capturedGain) : 1;
  const sampleRate = session.ctx.sampleRate;

  // The host scales the captured voice relative to its original pitch and gain.
  session.clock = {
   warp: __XenLiveTempo.clockWarp(sampleRate),
   startSec: session.startFrame / sampleRate + .008,
   intervalMs: session.intervalMs,
   pattern: session.pattern,
   slotVolumes: session.vols.map(volume => volume / attackGain),
   slotMicrotiming: session.micros,
   ...(pitchState ? { pitchRatios: pitchState.ratios.map(ratio => ratio / attackPitchRatio) } : {})
  };

  // Each host activates the plan after receiving all of its components.
  try {
   for (const component of /** @type {import('../ts/live/holdGesture').HoldTone[]} */ (session.pending)) {
    /** @type {AudioWorkletNode} */ (component.host.node).port.postMessage({
     type: 'HOLD_PLAN', id: session.id, epoch: component.epoch,
     clock: session.clock, index: session.index, offset: component.frame - firstFrame,
     slot: component.slot, record: component.copy, xInitial: session.initialX
    });
   }
   session.program = /** @type {import('../ts/live/holdGesture').HoldTone[]} */ (session.pending);
   session.pending = null;
   session.sealed = true;
   for (const host of session.hosts) {
    host.node.port.postMessage({
     type: 'HOLD_COMMIT', id: session.id, epoch: host.epoch,
     count: session.hostCounts.get(host), mode: 'tap'
    });
   }
  } catch {
   reject(session, 'plan-post');
  }
 }
 function modulate(/** @type {string} */ name,/** @type {number} */ x,/** @type {number} */ xNormalized){
  for(const s of sessions.values())if(s.key.startsWith(name+':')&&s.sealed&&s.gradientEnabled&&s.program?.some(p=>p.rebuild)){
   // Lightweight audio-rate target transport. No new preparation or slot clock.
   if(__XenHoldXLivePairExperiment&&Number.isFinite(xNormalized))for(const host of s.hosts)if(s.epochs.get(host)===host.epoch&&host.node?.port)
    host.node.port.postMessage({type:'HOLD_X_POSITION',id:s.id,epoch:host.epoch,position:Math.max(0,Math.min(1,xNormalized)),livePair:true});
   const records=s.program.map(p=>{if(p.rebuild)return p.rebuild(x);const rec=new Uint32Array(p.copy);if((rec[0]&255)===3&&rec[5]===2){const f=new Float32Array(rec.buffer),old=/** @type {number} */ (s.initialGradientAmount)>.1?.9:1,next=oZ(x,s.gradientEnabled,s.gradientMode).amount>.1?.9:1;f[12]*=next/old;}return rec;});
   __XenHoldMod.request(s,records,s.program.map(p=>p.frame-/** @type {number} */ (s.captureFrame)),__XenHoldXLivePairExperiment?xNormalized:null);
  }
 }
 return{modulate,/** @param {Xen.HoldSession} s */ isCurrent:s=>sessions.get(s.key)===s,session,capture,reject,peek:(/** @type {string} */ key)=>sessions.get(key)||null,stopKey:(/** @type {string} */ key)=>{failed.delete(key);stop(sessions.get(key))},clear,
  diagnostics:()=>({sessions:sessions.size,armed:[...sessions.values()].filter(s=>s.armed).length,pending:[...sessions.values()].filter(s=>s.sealed&&!s.armed).length,totals:{...totals},lastRejects:lastRejects.slice()})};
})();
