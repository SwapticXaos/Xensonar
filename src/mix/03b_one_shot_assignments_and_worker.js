/**
 * One-Shot Assignments, Live Output Port & Offline PCM Worker
 *
 * Part 2 of the Quick Menu runtime (continues 03_quick_menu__before_eq-core.js).
 * Owns session-scoped One-Shot Fill assignments, borrowed Live Room audio routing, and the HQ offline PCM pitch/loop Worker.
 */
/* Session-scoped One-Shot assignments. Resource ownership remains with its library.
   The legacy storage key is retained until the canonical Session migration. */
/* P34 META COHESION START */
const __XenOneShotAssignments = (() => {
  const KEY = "xensonar.one-shot-fill-probe.v0",
    listeners = new Set();
  const VALID = new Set([
    "material",
    "rootFollow",
    "drum",
    "instrumentSample",
    "instrumentRendered"
  ]);
  let /** @type {Readonly<Record<string, Xen.OneShotFills>>} */ state = Object.freeze({}),
    revision = 0;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (raw && typeof raw === "object" && !Array.isArray(raw)) state = Object.freeze(raw);
  } catch {}
  // React subscribes to an immutable revision, not to a stale legacy-storage object.
  const snapshot = () => revision,
    subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
  const emit = () => {
    revision++;
    for (const fn of listeners) fn();
  };
  const sessionKey = (/** @type {string | null | undefined} */ id) => (id ? "session:" + String(id) : "working");

  /** @returns {import('../ts/live/oneShotFills').FillRole} */
  const group = (/** @type {string} */ kind) => (kind === "drum" ? "drum" : "melodic");
  /** @returns {Xen.OneShotFills} */
  const read = (/** @type {string | null | undefined} */ id) => {
    if (id && typeof __XenMetaSessions !== "undefined") {
      const row = __XenMetaSessions.snapshot().saved.find((item) => item.id === id);
      if (row && Object.hasOwn(row, "oneShotFills")) return /** @type {Xen.OneShotFills} */ (row.oneShotFills);
    }
    if (!id && typeof __XenMetaSessions !== "undefined") {
      const canonical = __XenMetaSessions.workingOneShots();
      if (canonical) return canonical;
    }
    const data = state[sessionKey(id)];
    return data && typeof data === "object" ? data : { melodic: [], drum: [] };
  };
  const mutate = (/** @type {string | null | undefined} */ id, /** @type {(draft: Xen.OneShotFills) => boolean | void} */ operation) => {
    const key = sessionKey(id),
      old = read(id),
      next = { melodic: [...(old.melodic || [])], drum: [...(old.drum || [])] };
    const result = operation(next);
    if (result === false) return false;
    if (id) {
      // Commit through the existing canonical V2 Session transaction. No second
      // persistent saved-Session owner, and failures leave the slot unchanged.
      if (!__XenMetaSessions.updateSavedOneShots(id, next)) return false;
      emit();
      return true;
    }
    // Anonymous working copy is owned by the same Session V2 working serializer.
    if (!__XenMetaSessions.updateWorkingOneShots(next)) return false;
    emit();
    return true;
  };
  const assign = (/** @type {string | null | undefined} */ id, /** @type {Partial<Xen.OneShotSlot> & { kind: string; id: string; name: string }} */ entry) => {
    if (
      !entry ||
      !VALID.has(entry.kind) ||
      typeof entry.id !== "string" ||
      !entry.id ||
      typeof entry.name !== "string"
    )
      return false;
    const role = group(entry.kind);
    return mutate(id, (draft) => {
      if (draft[role].some((item) => item.kind === entry.kind && item.id === entry.id))
        return false;
      if (draft[role].length >= 12) return false;
      // The existing Session V2 codec validates and preserves the typed snapshot.
      // Do not claim that a sample asset exists merely because an ID was assigned.
      if (entry.kind === "instrumentSample" || entry.kind === "instrumentRendered") {
        if (role !== "melodic" || !__XenP36InstrumentFillTransfer.valid(entry)) return false;
        draft[role].push(/** @type {Xen.OneShotSlot} */ ({ ...entry }));
      } else
        draft[role].push({
          kind: entry.kind,
          id: entry.id,
          name: entry.name,
          playbackRole: "one-shot",
          volume: 1,
          pan: 0,
          ...(role === "melodic" ? { pitch: 0 } : {})
        });
    });
  };
  // P36-5G: pressing the source arrow again creates an independent Fill instance,
  // rather than silently rejecting the source's stable library identifier.
  // Source identity stays in sourceProvenance; instance identity owns edits/history.
  const assignTransfer = (/** @type {string | null | undefined} */ id, /** @type {Xen.OneShotSlot} */ source) => {
    if (
      !id ||
      !["instrumentSample", "instrumentRendered"].includes(source?.kind) ||
      !__XenP36InstrumentFillTransfer.valid(source)
    )
      return { ok: false, reason: "Instrument source or saved Session is invalid." };
    const slots = read(id).melodic || [];
    if (slots.length >= 12)
      return {
        ok: false,
        reason:
          "Melodic Fills already contains 12 entries. Remove an existing Fill before adding another."
      };
    const used = new Set(slots.filter((item) => item?.kind === source.kind).map((item) => item.id));
    let copy = 1,
      uid = source.id;
    while (used.has(uid) && copy < 13) {
      copy++;
      uid = source.id + "~" + copy;
    }
    if (used.has(uid)) return { ok: false, reason: "No free Melodic Fill instance identifier." };
    const item =
      copy === 1
        ? { ...source }
        : { ...source, id: uid, name: (source.name.slice(0, 232) + " · " + copy).slice(0, 240) };
    if (!__XenP36InstrumentFillTransfer.valid(item))
      return { ok: false, reason: "The instrument cannot be represented as an independent Fill." };
    let changedDuringCommit = false;
    const ok = mutate(id, (draft) => {
      if (
        draft.melodic.length >= 12 ||
        draft.melodic.some((row) => row.kind === item.kind && row.id === item.id)
      ) {
        changedDuringCommit = true;
        return false;
      }
      draft.melodic.push(item);
    });
    if (!ok)
      return {
        ok: false,
        reason: changedDuringCommit
          ? "The Fill list changed during transfer; retry."
          : __XenMetaSessions.snapshot().error ||
            "Session storage rejected the Fill; original Session remains unchanged."
      };
    const persisted = (read(id).melodic || []).find(
      (row) => row.kind === item.kind && row.id === item.id
    );
    if (!persisted || !__XenP36InstrumentFillTransfer.valid(persisted))
      return { ok: false, reason: "The saved Fill could not be verified after commit." };
    return { ok: true, item: persisted, copy };
  };
  const remove = (/** @type {string | null | undefined} */ id, /** @type {import('../ts/live/oneShotFills').FillRole} */ role, /** @type {number} */ index) =>
    mutate(id, (draft) => {
      if (
        !["melodic", "drum"].includes(role) ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= draft[role].length
      )
        return false;
      draft[role].splice(index, 1);
    });
  const setParam = (/** @type {string | null | undefined} */ id, /** @type {import('../ts/live/oneShotFills').FillRole} */ role, /** @type {number} */ index, /** @type {'volume' | 'pan' | 'pitch'} */ param, /** @type {any} */ value) =>
    mutate(id, (draft) => {
      if (
        !["melodic", "drum"].includes(role) ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= draft[role].length
      )
        return false;
      const ranges = { volume: [0, 2], pan: [-1, 1], pitch: [-24, 24] };
      if (!Object.hasOwn(ranges, param) || (role === "drum" && param === "pitch")) return false;
      const n = Number(value),
        [min, max] = ranges[param];
      if (!Number.isFinite(n) || n < min || n > max) return false;
      draft[role][index] = {
        ...draft[role][index],
        [param]: param === "pitch" ? Math.round(n) : n
      };
    });
  // P36-4: one atomic, session-owned editor commit. Do not rename the library
  // source: name is strictly a label on this one assigned Fill slot.
  const setSettings = (/** @type {string | null | undefined} */ id, /** @type {import('../ts/live/oneShotFills').FillRole} */ role, /** @type {number} */ index, /** @type {string} */ expectedKind, /** @type {string} */ expectedId, /** @type {Pick<Xen.OneShotSlot, 'name' | 'volume' | 'pan' | 'pitch' | 'samplePlaybackLengthSec'>} */ values) =>
    mutate(id, (draft) => {
      if (
        !["melodic", "drum"].includes(role) ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= draft[role].length
      )
        return false;
      const item = draft[role][index];
      if (!item || item.kind !== expectedKind || item.id !== expectedId) return false;
      if (!values || typeof values.name !== "string") return false;
      const name = values.name.trim();
      if (!name || name.length > 100 || /[\x00-\x1f\x7f]/.test(name)) return false;
      const volume = Number(values.volume),
        pan = Number(values.pan),
        pitch = Number(values.pitch);
      if (
        !Number.isFinite(volume) ||
        volume < 0 ||
        volume > 2 ||
        !Number.isFinite(pan) ||
        pan < -1 ||
        pan > 1 ||
        (role === "melodic" && (!Number.isInteger(pitch) || pitch < -24 || pitch > 24))
      )
        return false;
      const isNative = item.kind === "instrumentSample" || item.kind === "instrumentRendered";
      const rawLength = values.samplePlaybackLengthSec;
      if (
        isNative &&
        rawLength !== null &&
        (item.kind === "instrumentRendered" ||
          !Number.isFinite(rawLength) ||
          /** @type {number} */ (rawLength) < 0.05 ||
          /** @type {number} */ (rawLength) > 600)
      )
        return false;
      draft[role][index] = {
        ...item,
        name,
        volume,
        pan,
        ...(role === "melodic" ? { pitch } : {}),
        ...(isNative
          ? {
              samplePlaybackLengthSec:
                item.kind === "instrumentRendered" ? null : (rawLength ?? null)
            }
          : {})
      };
    });
  // Session-scoped Fill palette, not a mutation of the original resource library.
  // Reuse Meta's existing Frame / Background semantics with strict CSS hex validation.
  const setColor = (/** @type {string | null | undefined} */ id, /** @type {import('../ts/live/oneShotFills').FillRole} */ role, /** @type {number} */ index, /** @type {'border' | 'background'} */ channel, /** @type {any} */ value) =>
    mutate(id, (draft) => {
      if (
        !["melodic", "drum"].includes(role) ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= draft[role].length
      )
        return false;
      if (
        !["border", "background"].includes(channel) ||
        typeof value !== "string" ||
        !/^#[0-9a-f]{6}$/i.test(value)
      )
        return false;
      const prop = channel === "border" ? "fillFrame" : "fillPlate";
      draft[role][index] = { ...draft[role][index], [prop]: value.toLowerCase() };
    });
  const resetColor = (/** @type {string | null | undefined} */ id, /** @type {import('../ts/live/oneShotFills').FillRole} */ role, /** @type {number} */ index) =>
    mutate(id, (draft) => {
      if (
        !["melodic", "drum"].includes(role) ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= draft[role].length
      )
        return false;
      const next = { ...draft[role][index] };
      delete next.fillFrame;
      delete next.fillPlate;
      draft[role][index] = next;
    });
  // This time model intentionally follows the main room BPM, not source BPM.
  // Represents a free-phase one-bar window, without quantization to the global bar line.
  const barSeconds = (bpm, beatsPerBar = 4) => {
    const tempo = Number(bpm),
      beats = Number(beatsPerBar);
    if (!(tempo > 0 && tempo <= 1000 && Number.isFinite(beats) && beats > 0 && beats <= 32))
      throw Error("Invalid Live Room musical clock");
    return (60 * beats) / tempo;
  };
  return Object.freeze({
    snapshot,
    subscribe,
    refresh: emit,
    sessionKey,
    group,
    read,
    assign,
    assignTransfer,
    remove,
    setParam,
    setSettings,
    setColor,
    resetColor,
    barSeconds
  });
})();

/* One-Shot output is a borrowed port of the mounted Live Room audio graph.
   The Live Room owns the context and master bus; this bridge owns neither. */
const __XenOneShotLivePort = (() => {
  let /** @type {{ ctx: AudioContext; getBus: (ctx: AudioContext) => AudioNode } | null} */ current = null,
    powerActive = false;
  return Object.freeze({
    setPower(active) {
      powerActive = active === true;
      if (!powerActive && typeof __XenOneShotAudio !== "undefined") __XenOneShotAudio.stopAll();
    },
    attach(/** @type {AudioContext} */ ctx, /** @type {(ctx: AudioContext) => AudioNode} */ getBus) {
      if (!ctx || typeof getBus !== "function") return () => {};
      const binding = { ctx, getBus };
      current = binding;
      return () => {
        if (current === binding) current = null;
      };
    },
    /** @returns {import('../ts/live/oneShotFills').FillPort} */
    current() {
      const binding = current;
      if (!powerActive || !binding || binding.ctx.state !== "running")
        throw Error("Live Room Power must be active before playing a Fill.");
      const destination = binding.getBus(binding.ctx);
      if (!destination || destination.context !== binding.ctx)
        throw Error("Live Room master audio destination is unavailable.");
      return { ctx: binding.ctx, destination };
    }
  });
})();

/* One-Shot audio renderer: source-format dispatch, free-phase bar timing, bounded voices.
   The original library and live transport owners are never taken over. */
/* PITCH-HQ-01: the One-Shot offline PCM worker queue is shared with the
   Material Track pitch variants (same worker, same budget). Set once below. */
let __xenSharedOfflinePCMWorker = null;
const __XenOneShotAudio = (() => {
  const /** @type {Map<string, import('../ts/live/oneShotFills').FillPreparation>} */ prepared = new Map(),
    /** @type {Set<import('../ts/live/oneShotFills').FillVoice>} */ voices = new Set(),
    decodedSources = new Map();
  let /** @type {(() => any) | null} */ drumOwner = null,
    /** @type {import('../ts/live/oneShotFills').FillVoice | null} */ previewVoice = null,
    previewTicket = 0;
  // OSQR-PCMR-01: cold decoded source and hot rendered variants have distinct, bounded lifetimes.
  // Rendering is offline and never schedules Grains on the actual Live Room AudioContext.
  let sourceEpoch = 0;
  const /** @type {Record<string, number>} */ sourceGenerations = {
    drum: 0,
    material: 0,
    rootFollow: 0,
    instrumentSample: 0,
    instrumentRendered: 0
  };
  const SOURCE_BUDGET = 24 * 1024 * 1024,
    VARIANT_BUDGET = 48 * 1024 * 1024;
  const pcmBytes = (/** @type {AudioBuffer | null | undefined} */ buffer) => (buffer ? buffer.length * buffer.numberOfChannels * 4 : 0);
  /** Drops the oldest until the store fits. @template {{ status: string }} Row @param {Map<string, Row>} map
   * @param {number} budget bytes @param {(row: Row) => number} getSize @param {number} maxCount */
  const memoryBound = (map, budget, getSize, maxCount) => {
    let bytes = 0;
    for (const v of map.values()) bytes += getSize(v);
    for (const [key, row] of map) {
      if (bytes <= budget && map.size <= maxCount) break;
      if (row.status === "preparing") continue;
      bytes -= getSize(row);
      map.delete(key);
    }
  };
  /** Makes it the newest. @template Row @param {Map<string, Row>} map @param {string} key @param {Row} row */
  const touch = (map, key, row) => {
    map.delete(key);
    map.set(key, row);
  };
  /** @param {string} key @param {Blob} blob @returns {Promise<AudioBuffer>} */
  async function decodeSource(key, blob) {
    const cached = decodedSources.get(key);
    if (cached) {
      touch(decodedSources, key, cached);
      return cached.promise;
    }
    const epoch = sourceEpoch;
    /** @type {{ status: string; value: any; promise: Promise<any> | null }} */
    const entry = { status: "preparing", value: null, promise: null };
    decodedSources.set(key, entry);
    entry.promise = (async () => {
      // Decode away from the Live Room AudioContext; no live AudioNode access.
      const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
      if (!Offline) throw Error("Independent offline decoder unavailable.");
      const decoder = new Offline(2, 128, 44100);
      return await decoder.decodeAudioData(await blob.arrayBuffer());
    })().then(
      (buffer) => {
        entry.status = "ready";
        entry.value = buffer;
        if (epoch === sourceEpoch && decodedSources.get(key) === entry)
          memoryBound(decodedSources, SOURCE_BUDGET, (row) => pcmBytes(row.value), 8);
        return buffer;
      },
      (err) => {
        if (decodedSources.get(key) === entry) decodedSources.delete(key);
        throw err;
      }
    );
    return entry.promise;
  }

  // PCMR-03: a non-realtime Worker owns grain arithmetic. No WebAudio nodes,
  // Live Room AudioContext, AudioWorklet callbacks, or Session operations in it.
  // The worker is deliberately not an AudioWorklet: that would put heavy offline
  // calculation back under render-quantum realtime constraints.
  /* @xen-minify-worklet */
  const __xenOSQRWorkerCode = String.raw`"use strict";
// PCMR-04: Quality-bounded offline ONE-SHOT renderer. This runs only in a
// dedicated Worker, never in AudioWorklet's time-critical audio quantum.
// Windowed-sinc interpolation is polyphase-tabulated and bandlimited for pitch>1.
// PITCH-HQ-01: time-preserving, seamless LOOP render (Material Track pitch).
// Same kernel and registration principle as the one-shot path below, but the
// source and the output are cyclic: no edge fades, no boundary reflection,
// unity level. The one-shot path is untouched.
function xenRenderLoop(d){
 const {id,rate,pitch,channels}=d;
 if(!Number.isFinite(rate)||rate<8000||!Number.isFinite(pitch)||pitch<.24||pitch>4.01||
    !Array.isArray(channels)||!channels.length||channels.length>2||
    channels.some(c=>!(c instanceof Float32Array)||c.length!==channels[0].length))
  throw Error('Invalid loop render parameters');
 const L=channels[0].length;
 if(L<Math.round(.03*rate)||L>rate*600)throw Error('Loop length outside renderable range');
 for(const ch of channels)for(let i=0;i<L;i++)if(!Number.isFinite(ch[i]))throw Error('Non-finite input PCM cannot be rendered safely');
 const outputs=channels.map(()=>new Float32Array(L)),weights=new Float32Array(L);
 if(Math.abs(pitch-1)<1e-9){
  for(let c=0;c<channels.length;c++)outputs[c].set(channels[c]);
  self.postMessage({id,channels:outputs,grainCount:0,renderer:'pitchhq-loop-direct'},outputs.map(c=>c.buffer));return;
 }
 const nG=Math.max(2,Math.round(L/(.06*rate))),hop=L/nG;
 const taps=80,half=taps/2,phases=1024,cutoff=.47/Math.max(1,pitch);
 const kernels=new Float32Array(taps*(phases+1));
 for(let phase=0;phase<=phases;phase++){
  const fraction=phase/phases,off=phase*taps;let norm=0;
  for(let k=0;k<taps;k++){
   const x=k-(half-1)-fraction,angle=2*Math.PI*cutoff*x;
   const sinc=Math.abs(angle)<1e-9?1:Math.sin(angle)/angle;
   const win=.42-.5*Math.cos(2*Math.PI*k/(taps-1))+.08*Math.cos(4*Math.PI*k/(taps-1));
   const value=2*cutoff*sinc*win;kernels[off+k]=value;norm+=value;
  }
  if(Math.abs(norm)<1e-12)throw Error('Invalid sinc kernel');
  for(let k=0;k<taps;k++)kernels[off+k]/=norm;
 }
 const wrap=i=>{i%=L;return i<0?i+L:i};
 const sample=(channel,pos)=>{
  const base=Math.floor(pos),phase=Math.min(phases,Math.max(0,Math.round((pos-base)*phases)));
  const off=phase*taps,input=channels[channel],s0=base-half+1;let value=0;
  if(s0>=0&&s0+taps<=L)for(let i=0;i<taps;i++)value+=input[s0+i]*kernels[off+i];
  else for(let i=0;i<taps;i++)value+=input[wrap(s0+i)]*kernels[off+i];
  return value;
 };
 const linear=(channel,pos)=>{const i=Math.floor(pos),f=pos-i;return channels[channel][wrap(i)]*(1-f)+channels[channel][wrap(i+1)]*f};
 const transientMaterial=channels.some(input=>{
  const block=Math.max(64,Math.round(.012*rate));
  for(let i=0;i<L;i+=block){
   const end=Math.min(L,i+block);let sum2=0,peak=0,n=0;
   for(let j=i;j<end;j+=2){const v=Math.abs(input[j]);sum2+=v*v;peak=Math.max(peak,v);n++;}
   if(n>=12&&peak>.03&&peak*peak>18*sum2/n)return true;
  }
  return false;
 });
 const maxShift=Math.round(.006*rate),searchStep=Math.max(2,Math.floor(rate/8000)),checkStep=Math.max(2,Math.floor(rate/6000));
 for(let k=0;k<nG;k++){
  const center=k*hop,j0=Math.ceil(center-hop),j1=Math.ceil(center+hop);
  let shift=0;
  if(k>0&&!transientMaterial){
   // One source-time offset for the whole stereo signal, aligned against the
   // output already accumulated (previous grain; for the last grain also grain 0).
   const check=at=>{const scores=[];
    for(let ch=0;ch<outputs.length;ch++){let xy=0,xx=0,yy=0,n=0;
     for(let j=j0;j<j1;j+=checkStep){const dst=wrap(j),w=weights[dst];if(w<.2)continue;
      const x=outputs[ch][dst]/w,y=linear(ch,center+at+(j-center)*pitch);xy+=x*y;xx+=x*x;yy+=y*y;n++;}
     scores.push(n>=16&&xx>1e-7&&yy>1e-7?xy/Math.sqrt(xx*yy):null);}
    return scores;};
   const base=check(0),active=base.map((v,i)=>v!==null?i:-1).filter(i=>i>=0);
   if(active.length){
    const average=scores=>active.reduce((v,i)=>v+scores[i],0)/active.length;
    const baseScore=average(base);let bestScore=-2,bestAt=0;
    for(let at=-maxShift;at<=maxShift;at+=searchStep){const scores=check(at);
     if(active.some(i=>scores[i]===null||scores[i]<base[i]-.025))continue;
     const score=average(scores)-.008*Math.abs(at)/maxShift;if(score>bestScore){bestScore=score;bestAt=at;}}
    if(bestScore>.78&&bestScore>baseScore+.08)shift=bestAt;
   }
  }
  for(let j=j0;j<j1;j++){
   const w=.5-.5*Math.cos(Math.PI*(j-center+hop)/hop);if(w<1e-10)continue;
   const dst=wrap(j);weights[dst]+=w;const pos=center+shift+(j-center)*pitch;
   for(let ch=0;ch<outputs.length;ch++)outputs[ch][dst]+=sample(ch,pos)*w;
  }
 }
 for(let i=0;i<L;i++){const norm=weights[i]>1e-9?1/weights[i]:0;
  for(let ch=0;ch<outputs.length;ch++){const v=outputs[ch][i]*norm;if(!Number.isFinite(v))throw Error('Invalid offline PCM output');outputs[ch][i]=v;}}
 self.postMessage({id,channels:outputs,grainCount:nG,renderer:'pitchhq-loop-sinc80'},outputs.map(c=>c.buffer));
}
self.onmessage=e=>{
 const d=e.data;
 if(!d||d.type!=="render")return;
 if(d.loop===true){try{xenRenderLoop(d)}catch(error){self.postMessage({id:d.id,error:String(error?.message||error)})}return;}
 try{
  const {id,rate,sourceRate,frames,pitch,start,span,regionEnd,channels}=d;
  if(!Number.isFinite(rate)||rate<8000||!Number.isFinite(sourceRate)||sourceRate<8000||
     !Number.isInteger(frames)||frames<1||frames>rate*30||
     !Number.isFinite(pitch)||pitch<.24||pitch>4.01||
     !Number.isFinite(start)||!Number.isFinite(span)||!(span>0)||
     !Number.isFinite(regionEnd)||!(regionEnd>start)||
     !Array.isArray(channels)||!channels.length||channels.length>2||
     channels.some(c=>!(c instanceof Float32Array)||!c.length||c.length>sourceRate*600))
    throw Error('Invalid offline render parameters');
  const first=Math.max(0,Math.ceil(start*sourceRate)),
   last=Math.min(channels[0].length-1,Math.floor(regionEnd*sourceRate)-1);
  if(last<first||channels.some(c=>c.length<=last))throw Error('Empty/mismatched source PCM region');
  for(const ch of channels)for(let i=first;i<=last;i++)
   if(!Number.isFinite(ch[i]))throw Error('Non-finite input PCM cannot be rendered safely');
  const outputs=channels.map(()=>new Float32Array(frames));
  // Same principle as MaterialPhase's native PCM reader: no granular DSP
  // where the source already has precisely the requested pitch and duration.
  // Keep the one-shot's intrinsic edge envelope and the same 0.9 level.
  if(Math.abs(pitch-1)<1e-9&&rate===sourceRate&&last-first+1===frames){
   const tailFrames=Math.min(frames,Math.max(2,Math.round(.010*rate)));
   const attackFrames=Math.min(frames,Math.max(2,Math.round(.001*rate)));
   for(let i=0;i<frames;i++){
    const attack=i<attackFrames?.5-.5*Math.cos(Math.PI*i/(attackFrames-1)):1;
    const tail=i>=frames-tailFrames?.5-.5*Math.cos(Math.PI*(frames-1-i)/(tailFrames-1)):1;
    const f=.9*attack*tail;
    for(let ch=0;ch<outputs.length;ch++)outputs[ch][i]=channels[ch][first+i]*f;
   }
   self.postMessage({id,channels:outputs,grainCount:0,renderer:'osqr-pcmr06-direct-pcm'},outputs.map(c=>c.buffer));return;
  }
  const weights=new Float32Array(frames);
  const seconds=frames/rate,hop=.06,grainSec=.12,count=Math.ceil(seconds/hop);
  if(count>512)throw Error('Offline grain capacity exceeded');
  // A phase table avoids expensive trigonometric work per output sample.
  // 80-tap Blackman-windowed sinc; cutoff is below the source Nyquist
  // required after pitch-up, suppressing foldback aliasing.
  const taps=80,half=taps/2,phases=1024;
  const cutoff=.47/Math.max(1,pitch*sourceRate/rate);
  const kernels=new Float32Array(taps*(phases+1));
  for(let phase=0;phase<=phases;phase++){
   const fraction=phase/phases,off=phase*taps;
   let norm=0;
   for(let k=0;k<taps;k++){
    const x=k-(half-1)-fraction;
    const angle=2*Math.PI*cutoff*x;
    const sinc=Math.abs(angle)<1e-9?1:Math.sin(angle)/angle;
    const win=.42-.5*Math.cos(2*Math.PI*k/(taps-1))+.08*Math.cos(4*Math.PI*k/(taps-1));
    const value=2*cutoff*sinc*win;
    kernels[off+k]=value;norm+=value;
   }
   if(Math.abs(norm)<1e-12)throw Error('Invalid sinc kernel');
   for(let k=0;k<taps;k++)kernels[off+k]/=norm;
  }
  // Reflect indices at the source boundary. That preserves value continuity
  // even for exceptionally short audio clips; never splice to zeros between grains.
  const reflect=index=>{
   const size=last-first+1;if(size===1)return first;
   const period=2*(size-1);let offset=(index-first)%period;
   if(offset<0)offset+=period;
   return first+(offset<size?offset:period-offset);
  };
  const sample=(channel,pos)=>{
   const base=Math.floor(pos),fraction=pos-base;
   const phase=Math.min(phases,Math.max(0,Math.round(fraction*phases)));
   const off=phase*taps;let value=0;
   const input=channels[channel];
   for(let i=0;i<taps;i++)value+=input[reflect(base+i-half+1)]*kernels[off+i];
   return value;
  };
  // Detect sparse attacks at SOURCE scope. Mixed per-grain alignment and
  // per-grain bypass can modulate another stereo channel around a transient.
  // A percussive one-shot keeps the legacy time guide for its whole take;
  // stationary sustained material alone qualifies for correlation alignment.
  const transientMaterial=channels.some(input=>{
   const block=Math.max(64,Math.round(.012*sourceRate));
   for(let i=first;i<=last;i+=block){
    const end=Math.min(last+1,i+block);let sum2=0,peak=0,n=0;
    for(let j=i;j<end;j+=2){const v=Math.abs(input[j]);sum2+=v*v;peak=Math.max(peak,v);n++;}
    if(n>=12&&peak>.03&&peak*peak>18*sum2/n)return true;
   }
   return false;
  });
  let nGrains=0;
  const regionStart=first/sourceRate,regionFinish=(last+1)/sourceRate;
  for(let k=0;k<count;k++){
   const rel=k*hop,begin=Math.round(rel*rate);
   if(begin>=frames)break;
   const grainFrames=Math.min(frames-begin,Math.floor(Math.min(grainSec,seconds-rel)*rate));
   if(grainFrames<2)continue;
   nGrains++;
   const grainSpan=(grainFrames-1)*pitch/sourceRate*(sourceRate/rate);
   // Prefer the intended source time, but slide the *whole* grain backwards
   // near the end rather than truncating a partial grain and renormalizing a
   // discontinuity. Very short regions use reflected boundary extension.
   const desired=start+(rel/seconds)*span;
   const maxStart=Math.max(regionStart,regionFinish-grainSpan-1/sourceRate);
   // Reference-inspired offline grain registration: align a new reader with the
   // output already accumulated in its actual overlap. It is bounded to a
   // local ±6 ms search near the original time-guide position, never a live
   // AudioWorklet operation or a second transport clock.
   const anchored=Math.max(regionStart,Math.min(desired,maxStart));
   let sourceStart=anchored;
   if(k>0&&Math.abs(pitch-1)>1e-6&&
      weights[begin+Math.floor(Math.min(grainFrames-1,rate*.02))]>.05&&!transientMaterial){
    const len=Math.min(grainFrames,Math.floor(hop*rate));
    const from=Math.max(regionStart,anchored-.006),to=Math.min(maxStart,anchored+.006);
    const step=Math.max(2,Math.floor(rate/6000));
    const linear=(channel,pos)=>{const i=Math.floor(pos),f=pos-i;
     return channels[channel][reflect(i)]*(1-f)+channels[channel][reflect(i+1)]*f;};
    // One source-time offset for the whole stereo signal. Never optimize just
    // the left channel and thereby cause phase cancellation on the right.
    const check=where=>{
     const scores=[];
     for(let ch=0;ch<outputs.length;ch++){
      let xy=0,xx=0,yy=0,n=0;
      for(let j=step;j<len-step;j+=step){
       const dst=begin+j,w=weights[dst];if(w<.2)continue;
       const x=outputs[ch][dst]/w;
       const y=linear(ch,(where+j*pitch/rate)*sourceRate);
       xy+=x*y;xx+=x*x;yy+=y*y;n++;
      }
      // An approximately silent channel is not evidence of poor alignment:
      // exclude it rather than creating an impossible dual-channel target.
      scores.push(n>=16&&xx>1e-7&&yy>1e-7?xy/Math.sqrt(xx*yy):null);
     }
     return scores;
    };
    const base=check(anchored),active=base.map((v,i)=>v!==null?i:-1).filter(i=>i>=0);
    if(active.length){
     const average=scores=>active.reduce((v,i)=>v+scores[i],0)/active.length;
     const baseScore=average(base);let bestScore=-2,bestAt=anchored;
     for(let at=from;at<=to+1e-10;at+=Math.max(2,Math.floor(sourceRate/8000))/sourceRate){
      const scores=check(at);
      // A genuine improvement must not sacrifice another audible channel.
      if(active.some(i=>scores[i]===null||scores[i]<base[i]-.025))continue;
      const score=average(scores)-.008*Math.abs(at-anchored)/.006;
      if(score>bestScore){bestScore=score;bestAt=at;}
     }
     if(bestScore>.78&&bestScore>baseScore+.08)sourceStart=bestAt;
    }
   }
   for(let j=0;j<grainFrames;j++){
    const dst=begin+j;
    const win=.5-.5*Math.cos(2*Math.PI*j/(grainFrames-1));
    if(win<1e-10)continue;
    weights[dst]+=win;
    const pos=(sourceStart+j*pitch/rate)*sourceRate;
    for(let ch=0;ch<outputs.length;ch++)outputs[ch][dst]+=sample(ch,pos)*win;
   }
  }
  if(!nGrains)throw Error('No usable source grains');
  // Render a self-contained PCM envelope. Last sample is exactly zero;
  // source boundary handling above ensures no earlier hidden signal/silence cuts.
  const tailFrames=Math.min(frames,Math.max(2,Math.round(.010*rate)));
  const attackFrames=Math.min(frames,Math.max(2,Math.round(.001*rate)));
  for(let frame=0;frame<frames;frame++){
   const norm=weights[frame]>1e-9?.9/weights[frame]:0;
   const tail=frame>=frames-tailFrames?
    .5-.5*Math.cos(Math.PI*(frames-1-frame)/(tailFrames-1)):1;
   const attack=frame<attackFrames?
    .5-.5*Math.cos(Math.PI*frame/(attackFrames-1)):1;
   const factor=norm*tail*attack;
   for(let ch=0;ch<outputs.length;ch++){
    const result=outputs[ch][frame]*factor;
    if(!Number.isFinite(result))throw Error('Invalid offline PCM output');
    outputs[ch][frame]=result;
   }
  }
  self.postMessage({id,channels:outputs,grainCount:nGrains,renderer:'osqr-pcmr06-experimental-global-transient-guard-sinc80'},outputs.map(c=>c.buffer));
 }catch(error){self.postMessage({id:d.id,error:String(error?.message||error)});}
};`;
  const __xenOSQRPCMWorker = (() => {
    let /** @type {Worker | null} */ worker = null,
      serial = 0,
      /** @type {import('../ts/live/oneShotFills').PcmJob | null} */ active = null,
      bytesReserved = 0;
    const /** @type {import('../ts/live/oneShotFills').PcmJob[]} */ queued = [],
      /** @type {Map<number, import('../ts/live/oneShotFills').PcmJob>} */ waiting = new Map();
    // Worker input snapshots + result arrays + AudioBuffer-copy allowance, not
    // merely the ready-variant LRU. At most one job runs, two await admission.
    const MAX_JOBS = 8,
      MAX_RESERVED = 96 * 1024 * 1024,
      MAX_PER_JOB = 48 * 1024 * 1024;
    function release(/** @type {import('../ts/live/oneShotFills').PcmJob} */ row) {
      bytesReserved = Math.max(0, bytesReserved - row.bytes);
    }
    function failAll(/** @type {any} */ error) {
      if (active) {
        const job = active;
        active = null;
        waiting.delete(job.id);
        release(job);
        job.reject(error);
      }
      while (queued.length) {
        const job = /** @type {import('../ts/live/oneShotFills').PcmJob} */ (queued.shift());
        waiting.delete(job.id);
        release(job);
        job.reject(error);
      }
    }
    function ensure() {
      if (worker) return worker;
      if (
        typeof Worker !== "function" ||
        typeof Blob !== "function" ||
        typeof URL?.createObjectURL !== "function"
      )
        throw Error("Background Worker unavailable; silent PCM preparation disabled.");
      const url = URL.createObjectURL(new Blob([__xenOSQRWorkerCode], { type: "text/javascript" }));
      try {
        worker = new Worker(url, { name: "xensonar-oneshot-pcm-offline" });
      } finally {
        URL.revokeObjectURL(url);
      }
      worker.onmessage = (event) => {
        const { id, error, channels, grainCount } = event.data || {},
          row = waiting.get(id);
        if (!row || row !== active) return;
        waiting.delete(id);
        active = null;
        if (error) {
          release(row);
          row.reject(Error(error));
        } else {
          // Keep the allocation reserved until AudioBuffer.copyToChannel completes.
          let released = false;
          row.resolve({
            channels,
            grainCount,
            release() {
              if (!released) {
                released = true;
                release(row);
              }
            }
          });
        }
        pump();
      };
      worker.onerror = (event) => {
        const error = Error("Offline PCM Worker failed: " + (event?.message || "unknown"));
        failAll(error);
        worker?.terminate();
        worker = null;
      };
      return worker;
    }
    function pump() {
      if (active || !queued.length) return;
      let w;
      try {
        w = ensure();
      } catch (error) {
        failAll(error);
        return;
      }
      active = /** @type {import('../ts/live/oneShotFills').PcmJob} */ (queued.shift());
      try {
        w.postMessage(
          { type: "render", id: active.id, ...active.args },
          /** @type {import('../ts/live/oneShotFills').PcmRequest} */ (active.args).channels.map((c) => c.buffer)
        );
        active.args = null; // transferred arrays no longer hold useful data
      } catch (error) {
        const row = /** @type {import('../ts/live/oneShotFills').PcmJob} */ (active);
        active = null;
        waiting.delete(row.id);
        release(row);
        row.reject(error);
        pump();
      }
    }
    return Object.freeze({
      /** @param {import('../ts/live/oneShotFills').PcmRequest} args @returns {Promise<import('../ts/live/oneShotFills').PcmResult>} */
      render(args) {
        const sourceBytes = args.channels.reduce((n, c) => n + c.byteLength, 0);
        const framesBytes = args.frames * args.channels.length * 4;
        // Source snapshot (main + worker) and output (worker + AudioBuffer) are
        // conservatively charged while the job is pending or running.
        const reserve = 2 * (sourceBytes + framesBytes) + 1024 * 1024;
        if (
          !Number.isSafeInteger(reserve) ||
          reserve > MAX_PER_JOB ||
          waiting.size >= MAX_JOBS ||
          bytesReserved + reserve > MAX_RESERVED
        )
          return Promise.reject(
            Error("Offline PCM render capacity busy; retry when preparation completes.")
          );
        const id = ++serial;
        bytesReserved += reserve;
        return new Promise((resolve, reject) => {
          const row = { id, args, bytes: reserve, resolve, reject };
          waiting.set(id, row);
          queued.push(row);
          pump();
        });
      },
      pending: () => waiting.size,
      budget: () => ({
        jobs: waiting.size,
        bytesReserved,
        maxJobs: MAX_JOBS,
        maxBytes: MAX_RESERVED
      })
    });
  })();
  __xenSharedOfflinePCMWorker = __xenOSQRPCMWorker;
  /* MTW-03: the Wave Editor (its own script, outside this module) uses the same pitch engine for Pitch / Time: one renderer, one queue, one budget. */
  try {
    globalThis.__XenOfflinePCM = __xenOSQRPCMWorker;
  } catch {}
  /** Stretches a part of a recording to one bar. @param {Xen.OneShotSlot} item @param {import('../ts/live/oneShotFills').FillClock} t @param {import('../ts/live/oneShotFills').FillRegion} data
   * @returns {Promise<import('../ts/live/oneShotFills').PreparedFill>} */
  async function renderMaterialPCM(item, t, data) {
    const /** @type {AudioBuffer} */ source = data.buffer,
      rate = source?.sampleRate;
    if (!source || !(data.sourceSeconds > 0.002) || !(t.seconds > 0.002) || !(rate >= 8000))
      throw Error("OneShot PCM source/clock is not renderable.");
    const frames = Math.ceil(t.seconds * rate);
    if (frames > rate * 30) throw Error("OneShot bar is too long for bounded PCM.");
    const channelCount = Math.min(2, source.numberOfChannels);
    // Immutable source snapshot: transfer copied channel data, never detach
    // AudioBuffer's original channels or touch the Live Room PCM graph.
    const regionStart = Math.max(0, Math.floor(data.start * rate));
    const regionEnd = Math.min(
      source.length,
      Math.ceil(Math.min(source.duration, data.start + data.sourceSeconds) * rate)
    );
    if (regionEnd - regionStart < 2) throw Error("Source PCM region is too short");
    const channels = Array.from({ length: channelCount }, (_, ch) =>
      source.getChannelData(ch).slice(regionStart, regionEnd)
    );
    const pitch = Math.pow(2, Math.max(-24, Math.min(24, Number(item.pitch ?? 0))) / 12);
    const result = await __xenOSQRPCMWorker.render({
      rate,
      sourceRate: source.sampleRate,
      frames,
      pitch,
      start: 0,
      span: (regionEnd - regionStart) / rate,
      regionEnd: (regionEnd - regionStart) / rate,
      channels
    });
    try {
      const buffer = new AudioBuffer({
        length: frames,
        numberOfChannels: channelCount,
        sampleRate: rate
      });
      for (let ch = 0; ch < channelCount; ch++) buffer.copyToChannel(result.channels[ch], ch);
      return { kind: "materialPCM", storageFormat: data.storageFormat, buffer };
    } finally {
      result.release();
    }
  }
  // Native library mutations invalidate prepared PCM, but never interrupt a live voice.
  for (const event of [
    "xensonar:drum-config-updated",
    "xensonar:drum-config-deleted",
    "xensonar:drum-config-registered",
    "xensonar:drum-pattern-playlist-updated",
    "xensonar:material-updated",
    "xensonar:material-deleted",
    "xensonar:material-registered"
  ]) {
    window.addEventListener(event, () => {
      const kind = event.includes(":drum-") ? "drum" : "material";
      sourceGenerations[kind]++;
      if (kind === "material") {
        sourceGenerations.rootFollow++;
        sourceEpoch++;
        decodedSources.clear();
      }
      for (const key of prepared.keys())
        if (key.startsWith(kind + "|") || (kind === "material" && key.startsWith("rootFollow|")))
          prepared.delete(key);
      rewarmSoon();
    });
  }
  // FILL-ONSET-01: an invalidation must not leave the rack cold until the next
  // hover: the assigned Fills of the active Session are rendered again at once
  // (debounced, so a burst of library events costs one pass), and a press
  // shortly after the change finds a ready variant instead of silence.
  let rewarmTimer = null;
  function rewarmSoon() {
    clearTimeout(rewarmTimer);
    rewarmTimer = setTimeout(() => {
      rewarmTimer = null;
      try {
        const current = __XenMetaSessions.snapshot(),
          id = current.activePalette?.id ?? current.loadedId ?? null;
        const slots = __XenOneShotAssignments.read(id);
        for (const item of [...(slots.drum || []), ...(slots.melodic || [])])
          void prepare(item).catch(() => {});
      } catch {}
    }, 60);
  }
  // The native Sample Database has its own mutation event and generation owner.
  window.addEventListener("xensonar:melodic-sample-library-updated", (e) => {
    // A Sample ID is nested inside a preset; invalidate this small cache namespace.
    sourceEpoch++;
    sourceGenerations.instrumentSample++;
    for (const key of prepared.keys())
      if (key.startsWith("instrumentSample|")) prepared.delete(key);
    decodedSources.clear();
    rewarmSoon();
  });
  const sourceKey = (/** @type {Xen.OneShotSlot} */ item, /** @type {import('../ts/live/oneShotFills').FillClock} */ clock) =>
    [
      item.kind,
      item.kind === "instrumentRendered" || item.kind === "instrumentSample"
        ? item.sourceProvenance?.presetId
        : item.id,
      clock.bpm,
      clock.beatsPerBar,
      Number(item.pitch ?? 0),
      ...(item.kind === "instrumentSample"
        ? [item.samplePlaybackLengthSec ?? "full", item.sourceProvenance?.assetDigest ?? "missing"]
        : []),
      ...(item.kind === "instrumentRendered"
        ? [
            item.sourceProvenance?.rendererId ?? "missing",
            item.sourceProvenance?.renderPresetId ?? "missing"
          ]
        : []),
      sourceGenerations[item.kind] ?? 0,
      "osqr-pcmr06-experimental-global-transient-guard-sinc80-v1"
    ].join("|");
  // Library namespace is a locator, not the Fill's playback role or audio format.
  // The source bank already stores independent sourceKind/renderMode metadata.
  /** @param {Xen.OneShotSlot & { storageFormat?: string }} item @returns {import('../ts/live/oneShotFills').FillSource} */
  function resolveSource(item) {
    if (!item || typeof item.id !== "string" || !item.id)
      throw Error("Missing Fill resource identity.");
    const metadata = { playbackRole: "one-shot", locatorKind: item.kind, id: item.id };
    if (item.kind === "drum") return { ...metadata, storageFormat: "drum-events" };
    if (item.kind !== "material" && item.kind !== "rootFollow")
      throw Error("Unsupported source-library locator.");
    const bank = typeof Yp === "function" ? Yp() : null;
    const config = bank?.memberIds?.includes(item.id) ? bank.entryConfigs?.[item.id] : null;
    const audio = typeof bs === "function" ? bs().entries.find((e) => e.id === item.id) : null;
    const hasRawAudio = !!audio?.blob?.size;
    const hasSynth = !!(
      config?.sourceKind === "synth" &&
      config?.renderMode === "direct" &&
      config.synthPattern?.notes?.length
    );
    // A source can have both a saved PCM snapshot and a synthetic plan.
    // Preserve its chosen stored representation: never activate the Root Follow role.
    const requested = item.storageFormat;
    if (requested === "synthetic" && !hasSynth)
      throw Error("Saved synthetic representation is unavailable for this resource.");
    if (requested === "raw-audio" && !hasRawAudio)
      throw Error("Saved Raw Audio representation is unavailable for this resource.");
    if (
      requested === "synthetic" ||
      (!requested && item.kind === "rootFollow" && hasSynth) ||
      (!requested && !hasRawAudio && hasSynth)
    ) {
      /** hasSynth: there is a pattern. */
      const pattern = /** @type {{ notes: any[]; tracks: any[] }} */ (config?.synthPattern),
        notes = pattern.notes;
      const usesSamples =
        notes.some(
          (note) =>
            note.sourceMaterialId ||
            ["material-import", "sample-block", "synth-frozen-sample"].includes(
              note.renderSourceKind
            ) ||
            ["material-base", "material-fragment"].includes(note.noteClass) ||
            String(note.instrumentPresetOverride ?? "").startsWith("sample:")
        ) ||
        pattern.tracks.some((track) =>
          String(track.instrumentPreset ?? "").startsWith("sample:")
        );
      return {
        ...metadata,
        storageFormat: usesSamples ? "hybrid" : "synthetic",
        playbackBackend: "structured-events",
        config
      };
    }
    if (hasRawAudio) {
      const hybrid =
        /hybrid/i.test(String(audio.renderMode ?? "")) ||
        /hybrid/i.test(String(audio.workspaceOrigin ?? ""));
      return {
        ...metadata,
        storageFormat: hybrid ? "hybrid" : "raw-audio",
        playbackBackend: "pcm",
        audio
      };
    }
    if (config?.sourceKind === "material" || item.kind === "material")
      return { ...metadata, storageFormat: "raw-audio", playbackBackend: "pcm", audio: null };
    if (config?.sourceKind === "synth")
      return {
        ...metadata,
        storageFormat: "synthetic",
        playbackBackend: "structured-events",
        config,
        unsupported: true
      };
    throw Error(
      "Original audio package has neither a Raw Audio buffer nor a structured synthetic representation."
    );
  }
  /** @param {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowEntryConfig} config @param {import('../ts/live/oneShotFills').FillClock} clock */
  function synthFirstBarComposer(config, clock, pitchSemitones = 0) {
    const src = config?.synthPattern;
    if (!src?.notes?.length || !Array.isArray(src.tracks) || !src.tracks.length)
      throw Error("Saved Synthetic package has no playable event structure.");
    const originBeats = Number(src.beatsPerBar) || 4;
    const beatRatio = clock.beatsPerBar / originBeats;
    const firstBar = src.notes.filter(
      (note) =>
        Number.isFinite(note.startBeat) && note.startBeat >= 0 && note.startBeat < originBeats
    );
    if (!firstBar.length) throw Error("First source bar has no synthetic events.");
    // Each stored event is given its own pitch-line index. This preserves even
    // freely positioned, overlapping notes whose original channel indices coincide.
    const baseHz = Math.max(20, Number(src.baseHz) || 220),
      transpose = Math.pow(2, pitchSemitones / 12);
    const pitchLines = [],
      pitchSteps = [],
      notes = [];
    const barEnd = clock.beatsPerBar;
    for (const saved of firstBar) {
      const start = saved.startBeat * beatRatio;
      const length = Math.min(barEnd - start, (Number(saved.durationBeats) || 0.25) * beatRatio);
      if (!(length > 0)) continue;
      if (notes.length >= 512) throw Error("Synthetic Fill exceeds safe event limit (512).");
      const index = pitchLines.length;
      const hz = Math.max(20, Math.min(16000, (Number(saved.lineHz) || baseHz) * transpose));
      pitchLines.push({ hz, ratio: hz / (baseHz * transpose), offsetCents: 0 });
      pitchSteps.push({ ratio: hz / (baseHz * transpose), offsetCents: 0, muted: false });
      notes.push({
        ...saved,
        startBeat: start,
        endBeat: start + length,
        durationBeats: length,
        channelIndex: index,
        lineId: null,
        gridStepOffset: 0,
        octaveOffset: 0
      });
    }
    if (!notes.length) throw Error("First source bar has no synthetic events in range.");
    const originalActive = new Set(
      src.activeTrackIds?.length
        ? src.activeTrackIds
        : src.tracks.filter((t) => t.enabled !== false).map((t) => t.id)
    );
    const tracks = src.tracks.map((t) => {
      const patch = config.synthPatch?.trackPatches?.find((row) => row.id === t.id);
      const preset = t.instrumentPreset ?? patch?.instrumentPreset ?? null;
      if (
        !preset &&
        originalActive.has(t.id) &&
        notes.some((n) => n.trackId === t.id && !n.instrumentPresetOverride)
      )
        throw Error("Saved synthetic instrument is missing for track " + t.id + ".");
      return {
        ...t,
        instrumentPreset: preset,
        enabled: t.enabled !== false && originalActive.has(t.id)
      };
    });
    return {
      bars: 1,
      beatsPerBar: clock.beatsPerBar,
      stepsPerBar: Math.max(1, Number(src.stepsPerBar) || 16),
      segmentCount: Math.max(1, Number(src.segmentCount) || 4),
      baseHz: baseHz * transpose,
      tuning: src.tuning ?? "12edo",
      repetitionModel: src.repetitionModel ?? "octave",
      pitchLines,
      pitchSteps,
      timeGuideMarkers: [],
      tracks,
      notes,
      activeTrackIds: tracks.filter((t) => t.enabled !== false).map((t) => t.id)
    };
  }

  /** @returns {import('../ts/live/oneShotFills').FillClock} */
  function clock() {
    const raw = __XenMainRoomSessionBridge.liveClock();
    const bpm = Number(raw.bpm),
      beatsPerBar = Number(raw.beatsPerBar);
    const seconds = __XenOneShotAssignments.barSeconds(bpm, beatsPerBar);
    return { bpm, beatsPerBar, seconds };
  }
  function attachDrumOwner(/** @type {() => any} */ read) {
    drumOwner = read;
    queueMicrotask(() => {
      if (drumOwner !== read) return;
      const snapshot = __XenMetaSessions.snapshot();
      const id = snapshot.activePalette?.id ?? snapshot.loadedId ?? null;
      for (const item of __XenOneShotAssignments.read(id).drum || [])
        void prepare(item).catch(() => {});
    });
    return () => {
      if (drumOwner === read) drumOwner = null;
    };
  }
  /** @param {Xen.OneShotSlot} item @param {import('../ts/live/oneShotFills').FillClock} [providedClock] @returns {Promise<import('../ts/live/oneShotFills').PreparedFill>} */
  async function prepare(item, providedClock) {
    if (
      !item ||
      !["drum", "material", "rootFollow", "instrumentSample", "instrumentRendered"].includes(
        item.kind
      )
    )
      throw Error("Unsupported Fill source locator.");
    const t = providedClock || clock(),
      key = sourceKey(item, t);
    let row = prepared.get(key);
    if (row) {
      touch(prepared, key, row);
      return /** @type {Promise<import('../ts/live/oneShotFills').PreparedFill>} */ (row.promise);
    }
    if ([...prepared.values()].filter((value) => value.status === "preparing").length >= 8)
      throw Error("Too many pending OneShot preparations; retry after current render jobs finish.");
    row = { status: "preparing", value: null, promise: null };
    prepared.set(key, row);
    row.promise = (async () => {
      if (item.kind === "instrumentRendered") {
        if (!__XenP36InstrumentFillTransfer.valid(item))
          throw Error("Invalid saved native-variant assignment.");
        const preset = /** @type {string} */ (item.sourceProvenance.renderPresetId);
        if (
          __XenP36InstrumentFillTransfer.rendererPresetId(
            item.sourceProvenance.role,
            item.sourceProvenance.presetId
          ) !== preset
        )
          throw Error("Native PCM preset is no longer the saved source identity.");
        // Do not accidentally fall through to $3.subPulse: only the typed native
        // variant adapter or an existing engine-specific source adapter may render.
        const explicit = preset.startsWith("particle:") || preset.startsWith("wave:");
        if (explicit && !Uye(preset)) throw Error("No native Melodic adapter for this preset.");
        if (!explicit && !["nodal:", "entrophon:"].some((prefix) => preset.startsWith(prefix)))
          throw Error("Native PCM renderer is not available for this instrument.");
        const hz =
          (item.sourceProvenance.role === "particle" ? 330 : 220) * Math.pow(2, item.pitch / 12);
        const /** A composer with only what the renderer reads. @type {any} */ composer = {
          bars: 1,
          beatsPerBar: t.beatsPerBar,
          stepsPerBar: 16,
          segmentCount: 4,
          baseHz: hz,
          tuning: "12edo",
          repetitionModel: "octave",
          pitchLines: [{ hz, ratio: 1, offsetCents: 0 }],
          pitchSteps: [{ ratio: 1, offsetCents: 0, muted: false }],
          timeGuideMarkers: [],
          tracks: [
            {
              id: "p36-native",
              instrumentPreset: preset,
              instrumentRole: item.sourceProvenance.role,
              volume: 0.8,
              pan: 0,
              enabled: true
            }
          ],
          notes: [
            {
              id: "p36-native-note",
              trackId: "p36-native",
              channelIndex: 0,
              startBeat: 0,
              endBeat: Math.min(t.beatsPerBar, 1),
              durationBeats: Math.min(t.beatsPerBar, 1),
              velocity: 1
            }
          ],
          activeTrackIds: ["p36-native"]
        };
        const /** @type {AudioBuffer} */ buffer = await z$(
          {
            composer,
            bpm: t.bpm,
            bars: 1,
            trackIds: ["p36-native"],
            customDrumPattern: null,
            drumLevel: 0,
            drumCycleBars: 1
          },
          { excludeDrums: true, tailSec: 0.04 }
        );
        if (!buffer?.duration) throw Error("Native Melodic adapter produced no PCM.");
        const data = buffer.getChannelData(0);
        let power = 0;
        for (let i = 0; i < data.length; i += Math.max(1, Math.floor(data.length / 512)))
          power += data[i] * data[i];
        if (power < 1e-12) throw Error("Native Melodic adapter produced silent PCM.");
        return { kind: "synthetic", storageFormat: "engine-pcm", buffer };
      }
      if (item.kind === "instrumentSample") {
        if (!__XenP36InstrumentFillTransfer.valid(item))
          throw Error("Invalid Session sample assignment.");
        const record = await __xenSampleReadRecord(item.sourceProvenance.sampleId);
        if (!record?.blob?.size) throw Error("The saved native Sample Database asset is missing.");
        const digest = await __XenP36InstrumentFillTransfer.digest(record.blob);
        if (digest !== item.sourceProvenance.assetDigest)
          throw Error("The Sample Database asset changed after Fill transfer.");
        const buffer = await decodeSource(
          "sample|" + item.sourceProvenance.sampleId + "|" + digest + "|" + sourceEpoch,
          record.blob
        );
        const seconds =
          item.samplePlaybackLengthSec == null
            ? buffer.duration
            : Math.min(buffer.duration, item.samplePlaybackLengthSec);
        if (!(seconds > 0.002)) throw Error("Saved sample has no usable audio region.");
        return await renderMaterialPCM(item, t, {
          kind: "material",
          storageFormat: "raw-audio",
          buffer,
          start: 0,
          sourceSeconds: seconds
        });
      }
      await __XenStarterMaterial.ensure({ kind: item.kind, id: item.id });
      /** @type {any} */
      const source = resolveSource(item);
      if (source.playbackBackend === "structured-events") {
        if (source.unsupported) throw Error("Saved synthetic audio package is incomplete.");
        const /** A composer with only what the renderer reads. @type {any} */ composer = synthFirstBarComposer(
          source.config,
          t,
          Math.max(-24, Math.min(24, Number(item.pitch ?? 0)))
        );
        const request = {
          composer,
          bpm: t.bpm,
          bars: 1,
          trackIds: composer.activeTrackIds,
          customDrumPattern: null,
          drumLevel: 0,
          drumCycleBars: 1
        };
        const buffer = await z$(request, { excludeDrums: true, tailSec: 0.04 });
        if (!buffer || !buffer.duration)
          throw Error("The native synthetic renderer returned no audio.");
        return { kind: "synthetic", storageFormat: source.storageFormat, buffer };
      }
      if (source.playbackBackend === "pcm") {
        const data = source.audio ?? bs().entries.find((e) => e.id === item.id);
        if (!data?.blob?.size) throw Error("Original Material audio blob is unavailable.");
        const buffer = await decodeSource("asset|" + item.id + "|" + sourceEpoch, data.blob);
        const start = Math.max(0, Number(data.loopStartSec) || 0);
        const end = Math.min(
          buffer.duration,
          Number.isFinite(data.loopEndSec) && data.loopEndSec > start
            ? data.loopEndSec
            : buffer.duration
        );
        const bars = Math.max(1, Number(data.bars) || 1);
        const span = (end - start) / bars;
        if (!(span > 0.002)) throw Error("Material first bar contains no playable audio.");
        return await renderMaterialPCM(item, t, {
          kind: "material",
          storageFormat: source.storageFormat,
          buffer,
          start,
          sourceSeconds: span
        });
      }
      const input = drumOwner?.();
      if (!input) throw Error("Native Drum owner is not mounted.");
      const selected = input.drumEntries.find((e) => e.id === item.id);
      if (!selected) throw Error("Original Drum pattern is missing.");
      const params = JSON.parse(JSON.stringify(input.params));
      const saved =
        selected.kind === "exported"
          ? input.exportedDrums.find((e) => e.id === selected.value)
          : null;
      if (selected.kind === "exported" && !saved)
        throw Error("Original saved Drum pattern is missing.");
      const grid = saved ? im({ ...JSON.parse(JSON.stringify(saved)), useCustom: true }) : null;
      const original = grid ?? __mlGridFromSelection({ pattern: selected.value });
      const first = wg(original, 1, original.segmentsPerBar, original.segmentMarkers);
      first.useCustom = true;
      const request = {
        composer: /** A composer with only what the renderer reads. @type {any} */ ({
          bars: 1,
          beatsPerBar: t.beatsPerBar,
          stepsPerBar: 16,
          notes: [],
          tracks: [],
          activeTrackIds: []
        }),
        bars: 1,
        bpm: t.bpm,
        trackIds: [],
        drumCycleBars: 1,
        customDrumPattern: first,
        drumKit: saved?.drumKit ?? params.drumKit,
        drumLevel: 1,
        drumStyle: saved?.drumStyle ?? Q9(params),
        drumLaneKitOverrides:
          saved?.laneKitOverrides ?? saved?.drumLaneKits ?? params.drumLaneKits ?? {},
        drumLaneSettings: saved?.laneSettings ?? params.drumLaneSettings ?? {}
      };
      for (const lane of __f52SampleLanes) {
        const id = first.sampleSlots?.[lane]?.id;
        if (id && !(await gw(id))) throw Error("Missing drum sample: " + id);
      }
      const buffer = await z$(request, { drumOnly: true, tailSec: 0.04 });
      if (!buffer || !buffer.duration) throw Error("The native Drum renderer produced no audio.");
      return { kind: "drum", storageFormat: "drum-events", buffer };
    })().then(
      (value) => {
        row.status = "ready";
        row.value = value;
        if (prepared.get(key) === row)
          memoryBound(prepared, VARIANT_BUDGET, (row) => pcmBytes(row.value?.buffer), 16);
        return value;
      },
      (error) => {
        if (prepared.get(key) === row) prepared.delete(key);
        throw error;
      }
    );
    return row.promise;
  }
  function clearVoice(/** @type {import('../ts/live/oneShotFills').FillVoice} */ owner) {
    if (owner.done) return;
    owner.done = true;
    voices.delete(owner);
    if (previewVoice === owner) previewVoice = null;
    try {
      owner.nodes.forEach((n) => n.disconnect?.());
    } catch {}
    if (
      owner.eqId &&
      !owner.preview &&
      ![...voices].some(
        (v) =>
          !v.done &&
          v.eqId === owner.eqId &&
          v.ctx === owner.ctx &&
          v.destination === owner.destination
      )
    )
      __XenEQ.releaseRoute(owner.ctx, "oneShot", owner.destination, owner.eqId);
  }
  // Shared audio-parameter smoothing is the same contract as the main-room mixer;
  // a Fill needs its own short-lived nodes, not a second persistent mixer system.
  // P36-5: a native sampled sound must not inherit the Fill's legacy .72 attenuation.
  // This compensates one known level-domain discrepancy, NOT full timbre equivalence.
  const volumeValue = (/** @type {Xen.OneShotSlot} */ item) =>
    (["instrumentSample", "instrumentRendered"].includes(item.kind) ? 1 : 0.72) *
    Math.max(0, Math.min(2, Number(item.volume ?? 1)));
  const panValue = (/** @type {Xen.OneShotSlot} */ item) => Math.max(-1, Math.min(1, Number(item.pan ?? 0)));
  function mix(/** @type {BaseAudioContext} */ ctx, /** @type {AudioNode} */ destination, /** @type {number} */ at, /** @type {Xen.OneShotSlot} */ item, /** @type {number} */ end) {
    const gain = ctx.createGain(),
      pan = ctx.createStereoPanner(),
      volume = volumeValue(item);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.setValueAtTime(volume, Math.max(at, end - 0.008));
    gain.gain.linearRampToValueAtTime(0, end);
    pan.pan.setValueAtTime(panValue(item), at);
    gain.connect(pan);
    pan.connect(destination);
    return { gain, pan };
  }

  // PCMR-03: silent settings do not address active voices. The live EQ owner
  // retains its expressly live behavior; these three settings do not.
  /** @param {Xen.OneShotSlot} item @param {import('../ts/live/oneShotFills').FillClock} t @param {import('../ts/live/oneShotFills').PreparedFill} data */
  function firePrepared(item, t, data, sessionId = /** @type {string | null} */ (null), /** @type {import('../ts/live/oneShotFills').FillPort | null} */ previewPort = null) {
    // Live trigger keeps its original guarded port. Only Meta preview supplies the
    // existing independent PCM audition AudioContext and destination.
    // PCMR-05: reject an unprepared voice *before* reserving its EQ route.
    // Every buffer class has its own true audible end. An early-ending drum or
    // synthetic buffer must fade before its BufferSource naturally stops, not
    // at the later nominal Live-Room bar boundary.
    if (!data.buffer || !["drum", "synthetic", "materialPCM"].includes(data.kind))
      throw Error("OneShot PCM variant is not ready.");
    const audibleSeconds = Math.min(t.seconds, data.buffer.duration);
    if (!Number.isFinite(audibleSeconds) || audibleSeconds <= 0)
      throw Error("OneShot PCM has no audible duration.");
    const { ctx, destination } = previewPort ?? __XenOneShotLivePort.current();
    // FILL-ONSET-01: start at the context's current time, no added offset; the
    // only delay left is the context's own output latency.
    const at = ctx.currentTime,
      end = at + t.seconds,
      audibleEnd = at + audibleSeconds;
    // One shared EQ instance per assigned source and destination, not a DSP clone per triggered voice.
    const fillBus = previewPort
      ? destination
      : __XenEQ.route(ctx, "oneShot", /** @type {GainNode} */ (destination), item.kind + "|" + item.id);
    const output = mix(ctx, fillBus, at, item, audibleEnd),
      /** @type {import('../ts/live/oneShotFills').FillVoice} */ owner = {
        done: false,
        nodes: [output.gain, output.pan],
        sources: [],
        sessionId,
        kind: item.kind,
        id: item.id,
        ctx,
        at,
        end,
        audibleEnd,
        gain: output.gain,
        pan: output.pan,
        preview: !!previewPort,
        destination,
        eqId: previewPort ? null : item.kind + "|" + item.id,
        volume: volumeValue(item),
        panning: panValue(item)
      };
    voices.add(owner);
    const audible = [...voices].filter((v) => !v.done && !v.retiring);
    if (audible.length > 8) {
      const oldest = audible.find((v) => v !== owner);
      if (oldest) {
        oldest.retiring = true;
        const now = oldest.ctx.currentTime,
          fadeEnd = now + 0.008;
        try {
          const endpoint = oldest.audibleEnd ?? oldest.end;
          const fadeStart = Math.max(oldest.at ?? now, endpoint - 0.008);
          const remaining =
            endpoint <= now
              ? 0
              : now >= fadeStart
                ? (oldest.volume * (endpoint - now)) / Math.max(1e-6, endpoint - fadeStart)
                : oldest.volume;
          oldest.gain.gain.cancelScheduledValues(now);
          oldest.gain.gain.setValueAtTime(Math.max(0, remaining), now);
          oldest.gain.gain.linearRampToValueAtTime(0, fadeEnd);
        } catch {}
        for (const source of oldest.sources)
          try {
            source.stop(fadeEnd + 0.002);
          } catch {}
        setTimeout(() => clearVoice(oldest), 40);
      }
    }
    const connect = (/** @type {AudioBufferSourceNode} */ source) => {
      source.connect(output.gain);
      owner.sources.push(source);
      owner.nodes.push(source);
    };
    // All Fill classes now enter the same ONE ready-PCM playback seam; there
    // are no realtime material grain nodes in the one-shot trigger.
    const source = ctx.createBufferSource();
    source.buffer = data.buffer;
    connect(source);
    source.onended = () => clearVoice(owner);
    source.start(at, 0, audibleSeconds);
    source.stop(audibleEnd);
    setTimeout(() => clearVoice(owner), Math.ceil(audibleSeconds * 1000) + 120);
    if (previewPort) previewVoice = owner;
    return { start: at, end, bpm: t.bpm, beats: t.beatsPerBar };
  }
  function stopPreview() {
    ++previewTicket;
    const owner = previewVoice;
    previewVoice = null;
    if (!owner) return;
    for (const source of owner.sources)
      try {
        source.stop();
      } catch {}
    clearVoice(owner);
  }
  async function preview(/** @type {Xen.OneShotSlot} */ item) {
    if (previewVoice?.id === item?.id && previewVoice.kind === item.kind) {
      stopPreview();
      return { ok: true, message: "Fill preview stopped." };
    }
    stopPreview();
    const ticket = previewTicket;
    // The same independent Context used by Grid & Loops previews. Resume on
    // user activation, before asynchronous preparation can consume the gesture.
    const ctx = __XenSessionPCM.getContext();
    if (ctx.state === "suspended") await ctx.resume();
    if (ctx.state !== "running") throw Error("Meta preview audio context could not start.");
    const t = clock(),
      data = await prepare(item, t);
    if (ticket !== previewTicket) return { ok: false, message: "Preview cancelled." };
    // A prepared buffer is not proof of audible output; reject silent PCM before advertising playback.
    if (data.buffer) {
      const length = data.buffer.length || 0,
        channels = data.buffer.numberOfChannels || 1;
      let energy = 0,
        peak = 0,
        samples = 0;
      const step = Math.max(1, Math.floor(length / 512));
      for (let channel = 0; channel < channels; channel++) {
        const pcm = data.buffer.getChannelData(channel);
        for (let k = 0; k < pcm.length; k += step) {
          const v = pcm[k];
          energy += v * v;
          peak = Math.max(peak, Math.abs(v));
          samples++;
        }
      }
      if (!samples || peak < 1e-6 || energy / samples < 1e-12)
        throw Error("Fill preview rendered silent PCM.");
    }
    // Same renderer, first-bar window, PCM/granular reading, gain and pan.
    // Live Room Power and its master bus are deliberately never consulted.
    firePrepared(item, t, data, null, { ctx, destination: ctx.destination });
    return { ok: true, message: "▶ " + item.name + " · independent Fill preview" };
  }
  async function trigger(/** @type {Xen.OneShotSlot} */ item, sessionId = /** @type {string | null} */ (null)) {
    // Trigger is a pure ready-PCM lookup. A cold fill starts background preparation
    // but MUST NOT await a renderer in the time-critical input-handler path.
    const t = clock(),
      key = sourceKey(item, t),
      row = prepared.get(key);
    if (row?.status !== "ready") {
      if (!row)
        void prepare(item, t).catch((error) => console.warn("[xensonar][fill-prepare]", error));
      return { ok: false, message: "Preparing " + item.name + " in background · play when ready." };
    }
    const data = /** @type {import('../ts/live/oneShotFills').PreparedFill} */ (row.value);
    // Render/read may take time. Do not fire a stale sound into another Session,
    // with an obsolete pitch, changed sample, or a changed musical clock.
    const current = __XenMetaSessions.snapshot();
    const activeId = current.activePalette?.id ?? current.loadedId ?? null;
    const latest = __XenOneShotAssignments
      .read(sessionId)
      [__XenOneShotAssignments.group(item.kind)]?.find(
        (x) => x.kind === item.kind && x.id === item.id
      );
    if (activeId !== sessionId || !latest || sourceKey(latest, clock()) !== key)
      return { ok: false, message: "Fill changed while preparing · play the current sound." };
    // Live Room Power and master bus remain mandatory; never substitute Meta audio.
    const result = firePrepared(latest, t, data, sessionId);
    window.dispatchEvent(
      new CustomEvent("xensonar:one-shot-fill-started", {
        detail: {
          kind: "one-shot-fill",
          playbackRole: "one-shot",
          sourceLibraryKind: latest.kind,
          storageFormat: data.storageFormat,
          id: latest.id,
          ...result
        }
      })
    );
    return { ok: true, message: "▶ " + latest.name + " · one live-room bar" };
  }
  return Object.freeze({
    clock,
    resolveSource,
    synthFirstBarComposer,
    attachDrumOwner,
    prepare,
    trigger,
    preview,
    stopPreview,
    stopAll() {
      for (const owner of [...voices]) {
        if (owner.preview) continue;
        for (const source of owner.sources)
          try {
            source.stop();
          } catch {}
        clearVoice(owner);
      }
    },
    __testFirePrepared: firePrepared,
    __testRenderMaterialPCM: renderMaterialPCM,
    prepared: () =>
      [...prepared].map(([key, value]) => ({
        key,
        status: value.status,
        bytes: pcmBytes(value.value?.buffer)
      })),
    cachedSourceCount: () => decodedSources.size,
    activeVoices: () => voices.size,
    renderBudget: () => __xenOSQRPCMWorker.budget()
  });
})();
/* PITCH-HQ-01: a resting Material Track pitch plays a pre-rendered,
   time-preserving loop variant from the shared offline PCM worker (80-tap
   windowed-sinc granular, cyclic). The realtime lane shifter only bridges the
   difference while the hand moves. Variants live with the decoded source buffer
   (WeakMap), at most the active and the newest per source; nothing is persisted.
   Loops whose render would exceed the worker job budget keep the realtime path. */
const __XenMaterialPitchVariants = (() => {
  const REST_MS = 350,
    JOB_LIMIT = 48 * 1024 * 1024;
  const /** @type {WeakMap<AudioBuffer, Map<string, import('../ts/live/materialPlayer').PitchVariant>>} */ bySource = new WeakMap(),
    /** @type {Map<string, import('../ts/live/materialPlayer').PitchSource>} */ sources = new Map(),
    /** @type {Map<string, { cents: number; row: import('../ts/live/materialPlayer').PitchVariant }>} */ active = new Map(),
    /** @type {Map<string, number>} */ versions = new Map(),
    /** @type {Map<string, any>} */ timers = new Map(),
    /** @type {Map<string, number>} */ lastPitch = new Map(),
    listeners = new Set();
  let revision = 0;
  const emit = () => {
    for (const fn of listeners) fn();
  };
  const bump = (/** @type {string} */ id) => {
    versions.set(id, (versions.get(id) ?? 0) + 1);
    revision++;
    emit();
  };
  /** Loop range in samples. */
  const regionOf = (/** @type {AudioBuffer} */ buffer, /** @type {import('../ts/live/materialPlayer').PitchSource['entry']} */ entry) => {
    const sr = buffer.sampleRate,
      len = buffer.length;
    const a = Math.max(0, Math.min(len - 1, Math.round((Number(entry?.loopStartSec) || 0) * sr)));
    const end = Number.isFinite(entry?.loopEndSec) ? /** @type {any} */ (entry).loopEndSec : buffer.duration;
    const b = Math.max(a + 1, Math.min(len, Math.round(end * sr)));
    return { a, b };
  };
  const keyOf = (/** @type {number} */ cents, /** @type {{ a: number; b: number }} */ r) => cents + "|" + r.a + "|" + r.b;
  const isActive = (/** @type {import('../ts/live/materialPlayer').PitchVariant} */ row) => {
    for (const v of active.values()) if (v.row === row) return true;
    return false;
  };
  /** @param {AudioBuffer} buffer @param {string} key @param {boolean} create @returns {import('../ts/live/materialPlayer').PitchVariant | null} */
  function rowFor(buffer, key, create) {
    let map = bySource.get(buffer);
    if (!map) {
      if (!create) return null;
      map = new Map();
      bySource.set(buffer, map);
    }
    let row = map.get(key);
    if (!row && create) {
      row = { status: "idle", buffer: null, map, key };
      map.set(key, row);
    }
    return row || null;
  }
  function schedule(/** @type {string} */ id, ms = REST_MS) {
    clearTimeout(timers.get(id));
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id);
        void render(id);
      }, ms)
    );
  }
  async function render(/** @type {string} */ id) {
    const src = sources.get(id),
      buffer = src?.buffer.deref(),
      ctx = src?.ctx.deref();
    if (!buffer || !ctx || ctx.state === "closed") return;
    const cents = __XenMaterialVoiceMix.get(id).pitch,
      current = active.get(id)?.cents ?? 0;
    if (Math.abs(cents) < 0.05) {
      if (Math.abs(current) >= 0.05) bump(id);
      return;
    }
    const r = regionOf(buffer, /** @type {import('../ts/live/materialPlayer').PitchSource} */ (src).entry),
      len = r.b - r.a,
      count = Math.min(2, buffer.numberOfChannels);
    if (
      len < Math.round(0.03 * buffer.sampleRate) ||
      2 * (2 * len * count * 4) + 1048576 > JOB_LIMIT
    )
      return;
    const row = /** @type {import('../ts/live/materialPlayer').PitchVariant} */ (rowFor(buffer, keyOf(cents, r), true));
    if (row.status === "ready") {
      if (current !== cents) bump(id);
      return;
    }
    if (row.status !== "idle") return;
    row.status = "pending";
    try {
      const /** @type {Float32Array[]} */ channels = [];
      for (let c = 0; c < count; c++) channels.push(buffer.getChannelData(c).slice(r.a, r.b));
      const result = await __xenSharedOfflinePCMWorker.render({
        loop: true,
        rate: buffer.sampleRate,
        sourceRate: buffer.sampleRate,
        frames: len,
        pitch: Math.pow(2, cents / 1200),
        channels
      });
      try {
        if (/** @type {string} */ (ctx.state) === "closed") {
          row.status = "idle";
          return;
        }
        const out = ctx.createBuffer(result.channels.length, len, buffer.sampleRate);
        result.channels.forEach((data, i) => out.copyToChannel(data, i));
        row.buffer = out;
        row.status = "ready";
      } finally {
        result.release();
      }
      for (const [key, other] of row.map)
        if (other !== row && other.status === "ready" && !isActive(other)) row.map.delete(key);
      if (
        sources.get(id)?.buffer.deref() === buffer &&
        __XenMaterialVoiceMix.get(id).pitch === cents &&
        (active.get(id)?.cents ?? 0) !== cents
      )
        bump(id);
    } catch (error) {
      const busy = /capacity busy/i.test(String(error?.message || ""));
      row.status = busy ? "idle" : "failed";
      if (busy) schedule(id, 1200);
      else
        console.warn(
          "[xensonar][material-pitch-hq] realtime pitch stays active",
          id,
          String(error?.message || error)
        );
    }
  }
  __XenMaterialVoiceMix.subscribe(() => {
    for (const id of sources.keys()) {
      const pitch = __XenMaterialVoiceMix.get(id).pitch;
      if (lastPitch.get(id) !== pitch) {
        lastPitch.set(id, pitch);
        schedule(id);
      }
    }
  });
  /* Called once per voice start by $fe. Returns the ready variant or null and
    asks for one when a pitch is set. Never blocks the start. */
  /** @param {BaseAudioContext} ctx @param {AudioBuffer} buffer @param {import('../ts/live/materialPlayer').PitchSource['entry']} entry @param {string} id @param {number} cents */
  function resolve(ctx, buffer, entry, id, cents) {
    if (!id || !buffer || typeof WeakRef !== "function") return null;
    sources.set(id, { ctx: new WeakRef(ctx), buffer: new WeakRef(buffer), entry });
    lastPitch.set(id, cents);
    if (Math.abs(cents) >= 0.05) {
      const row = rowFor(buffer, keyOf(cents, regionOf(buffer, entry)), false);
      if (row?.status === "ready" && row.buffer && row.buffer.sampleRate === ctx.sampleRate) {
        active.set(id, { cents, row });
        return {
          buffer: row.buffer,
          cents,
          entry: { ...entry, loopStartSec: 0, loopEndSec: row.buffer.duration }
        };
      }
      schedule(id, 0);
    }
    active.delete(id);
    return null;
  }
  if (typeof globalThis !== "undefined")
    globalThis.__XEN_MATERIAL_PITCH_HQ__ = {
      get state() {
        return {
          revision,
          active: Object.fromEntries([...active].map(([id, v]) => [id, v.cents]))
        };
      }
    };
  return Object.freeze({
    resolve,
    version: (id) => versions.get(id) ?? 0,
    revision: () => revision,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    diagnostics: () => ({
      revision,
      active: Object.fromEntries([...active].map(([id, v]) => [id, v.cents]))
    })
  });
})();
globalThis.__XenOneShotDebug = Object.freeze({
  assignments: __XenOneShotAssignments,
  audio: __XenOneShotAudio,
  silentEdits: () => __XenOSQRSilentEdit.pending()
});

const __XenQuick = (() => {
  const /** @type {Map<string, import('../ts/live/quickRack').LibraryAdapter>} */ adapters = new Map(),
    listeners = new Set(),
    /** @type {Record<string, string>} */ icons = { grid: "🪜", material: "📀", rootFollow: "🎼", drum: "🥁", bass: "🎸" };
  let /** @type {Xen.SessionItem | null} */ active = null,
    items = /** @type {Xen.SessionItem[]} */ ([]),
    pulse = 0,
    /** @type {(() => void) | null} */ closeActive = null,
    storageError = "";
  try {
    const saved = JSON.parse(
      localStorage.getItem("xensonar.quick-menu.v2") ||
        localStorage.getItem("xensonar.quick-menu.v1") ||
        "[]"
    );
    items = __xenValidateQuickItems(saved);
  } catch (error) {
    storageError = "Quick Access: " + error.message;
  }
  let activationSerial = 0;
  let /** @type {Record<string, string | null>} */ selectedByKind = {},
    /** @type {import('../ts/live/quickRack').QuickSnapshot['hotkeys']} */ hotkeys = { material: [], rootFollow: [] },
    /** @type {import('../ts/live/quickRack').QuickSnapshot['tilePulse']} */ tilePulse = null,
    tileTimer = null,
    tileSerial = 0;
  /** @type {import('../ts/live/quickRack').QuickSnapshot} */
  let snapshot = { items, active, pulse, hotkeys, tilePulse, storageError, selectedByKind };
  const emit = () => {
    snapshot = { items, active, pulse, hotkeys, tilePulse, storageError, selectedByKind };
    for (const fn of listeners) fn();
  };
  function setSelected(/** @type {string} */ kind, /** @type {string | null | undefined} */ id) {
    if (!icons[kind] || id === undefined || id === null) return;
    let key = String(id);
    if (kind === "grid") {
      // A tuning ID and a saved Grid tile instance ID are NOT interchangeable.
      // Preserve the activated tile across the asynchronous workbench callback.
      if (__XenBassGrid.liveOverride()?.tuningId === key) return;
      const tileKey = (/** @type {Xen.SessionItem} */ item) => item.instanceId || "legacy:" + item.id;
      const exact = items.find((item) => item.kind === "grid" && tileKey(item) === key);
      if (exact) key = tileKey(exact);
      else {
        const current = items.find(
          (item) => item.kind === "grid" && tileKey(item) === selectedByKind.grid
        );
        if (current?.id === key) return;
        const match = items.find((item) => item.kind === "grid" && item.id === key);
        key = match ? tileKey(match) : "legacy:" + key;
      }
    }
    if (selectedByKind[kind] === key) return;
    selectedByKind = { ...selectedByKind, [kind]: key };
    emit();
  }
  function syncHotkeys(/** @type {string} */ kind, /** @type {import('../ts/live/quickRack').LibraryAdapter['entries']} */ entries) {
    if (!Object.hasOwn(hotkeys, kind)) return;
    const ids = entries.slice(0, __XenLoopHotkeys.length).map((entry) => entry.id);
    if (ids.join("\0") === hotkeys[kind].join("\0")) return;
    hotkeys = { ...hotkeys, [kind]: ids };
    emit();
  }
  function pulseEntry(/** @type {string} */ kind, /** @type {string} */ id) {
    if (tileTimer) clearTimeout(tileTimer);
    const serial = ++tileSerial;
    tilePulse = { kind, id, serial };
    emit();
    tileTimer = setTimeout(() => {
      tileTimer = null;
      if (tilePulse?.serial === serial) {
        tilePulse = null;
        emit();
      }
    }, 220);
  }
  function save() {
    try {
      localStorage.setItem("xensonar.quick-menu.v2", JSON.stringify(items));
      storageError = "";
    } catch (error) {
      storageError = "Quick Access: " + error.message;
    }
    emit();
  }
  return {
    setSelected,
    restoreSelection(/** @type {Record<string, string | null>} */ value, /** @type {import('../ts/live/quickRack').GridOverride | null} */ override) {
      selectedByKind = { ...value };
      __XenBassGrid.setLiveOverride(override);
      emit();
    },
    restoreGridSelection(/** @type {string | null | undefined} */ value, /** @type {import('../ts/live/quickRack').GridOverride | null} */ override) {
      selectedByKind = { ...selectedByKind, grid: value ?? null };
      __XenBassGrid.setLiveOverride(override);
      emit();
    },
    clearGridSelection() {
      selectedByKind = { ...selectedByKind, grid: null };
      __XenBassGrid.clearLiveOverride();
      emit();
    },
    refreshLibraries: emit,
    /** @type {() => Xen.SessionItem[]} */
    getItems: () => items.map((e) => JSON.parse(JSON.stringify(e))),
    replaceItemsTransient(/** @type {Xen.SessionItem[]} */ value) {
      activationSerial++;
      items = __xenValidateQuickItems(value);
      emit();
      return items.map((e) => JSON.parse(JSON.stringify(e)));
    },
    replaceItems(/** @type {Xen.SessionItem[]} */ value) {
      activationSerial++;
      const next = __xenValidateQuickItems(value);
      try {
        localStorage.setItem("xensonar.quick-menu.v2", JSON.stringify(next));
      } catch (error) {
        storageError = "Quick Access: " + error.message;
        emit();
        throw error;
      }
      items = next;
      storageError = "";
      emit();
      return next.map((e) => JSON.parse(JSON.stringify(e)));
    },
    icons,
    adapters,
    syncHotkeys,
    pulseEntry,
    snapshot: () => snapshot,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    register(/** @type {string} */ kind, /** @type {import('../ts/live/quickRack').LibraryAdapter} */ adapter) {
      adapters.set(kind, adapter);
      setSelected(kind, adapter.selected);
      syncHotkeys(kind, adapter.entries);
      if (kind === "grid" && typeof __XenMainRoomSessionBridge !== "undefined")
        __XenMainRoomSessionBridge.initializeStarter();
      return () => {
        if (adapters.get(kind) === adapter) {
          adapters.delete(kind);
          syncHotkeys(kind, []);
        }
      };
    },
    signal() {
      pulse++;
      emit();
    },
    setActive(/** @type {Xen.SessionItem | null} */ value, /** @type {(() => void) | undefined} */ close) {
      if (value) closeActive = close ?? closeActive;
      else closeActive = null;
      if (active?.kind === value?.kind && active?.id === value?.id && active?.name === value?.name)
        return;
      active = value;
      emit();
    },
    add(/** @type {Xen.SessionItem} */ entry) {
      if (!entry || !icons[entry.kind] || typeof entry.id !== "string") return;
      if (!items.some((e) => __xenGridKey(e) === __xenGridKey(entry))) {
        items = __xenValidateQuickItems([
          ...items,
          entry.kind === "grid"
            ? {
                kind: "grid",
                id: entry.id,
                name: String(entry.name || entry.id),
                instanceId: entry.instanceId || __xenGridUid(),
                gridProfile: entry.gridProfile
              }
            : { kind: entry.kind, id: entry.id, name: String(entry.name || entry.id) }
        ]);
        save();
      }
    },
    remove(/** @type {Xen.SessionItem} */ entry) {
      const next = items.filter((e) => __xenGridKey(e) !== __xenGridKey(entry));
      if (next.length === items.length) return false;
      // M4: A failed localStorage write MUST NOT remove the in-memory tile.
      this.replaceItems(next);
      __XenMaterialLayers.prune(next.filter((e) => e.kind === "material").map((e) => e.id));
      return true;
    },
    dismiss() {
      if (!active) return false;
      closeActive?.();
      return true;
    },
    /** Runs `action` once a starter material is there; null = something else was chosen in the meantime.
     * @template Result @param {Xen.SessionItem} entry @param {() => Result} action @returns {Promise<Result | null>} */
    performPrepared: async function (entry, action) {
      const ticket = ++activationSerial;
      try {
        if (entry.kind === "material" && String(entry.id).startsWith("loop-rec-"))
          await __ensureMaterialLibraryHydrated();
        await __XenStarterMaterial.ensure(entry);
      } catch (error) {
        if (ticket !== activationSerial) return null;
        throw error;
      }
      if (ticket !== activationSerial) return null;
      return action();
    },
    activatePrepared(/** @type {Xen.SessionItem} */ entry) {
      return this.performPrepared(entry, () => this.activate(entry));
    },
    cancelActivation() {
      activationSerial++;
    },
    activate(/** @type {Xen.SessionItem} */ entry) {
      activationSerial++;
      const adapter = adapters.get(entry.kind);
      if (!adapter) return false;
      const current = adapter.entries.find((e) => e.id === entry.id);
      if (!current) return false;
      if (entry.kind === "grid" && entry.gridProfile) {
        if (!__XenMainRoomSessionBridge.applyGridProfile(entry)) return false;
      } else adapter.choose(current.id);
      if (entry.kind === "grid") {
        if (!entry.gridProfile) __XenBassGrid.clearLiveOverride();
        selectedByKind = { ...selectedByKind, grid: entry.instanceId || "legacy:" + entry.id };
        emit();
      } else setSelected(entry.kind, current.id);
      pulseEntry(
        entry.kind,
        entry.kind === "grid" ? entry.instanceId || "legacy:" + entry.id : current.id
      );
      return true;
    },
    cycle(/** @type {number} */ dir) {
      if (!active) return false;
      const order = ["grid", "material", "rootFollow", "drum", "bass", "meta"],
        /** @type {Record<string, string>} */ events = {
          grid: "xensonar:open-grid-tuning-rack",
          material: "xensonar:open-material-loop-manager",
          rootFollow: "xensonar:open-root-follow-loop-manager",
          drum: "xensonar:open-drum-pattern-manager",
          bass: "xensonar:open-bass-pattern-manager",
          meta: "xensonar:open-meta-menu"
        };
      const at = order.indexOf(active.kind);
      if (at < 0) return false;
      const next = order[(at + dir + order.length) % order.length],
        close = closeActive;
      close?.();
      active = null;
      closeActive = null;
      emit();
      window.setTimeout(() => {
        if (next === "meta") {
          window.dispatchEvent(new CustomEvent(events[next]));
          return;
        }
        // Native buttons own the real modal-open state; the legacy event remains a fallback.
        if (typeof __xenOpenOriginalLibrary !== "function" || !__xenOpenOriginalLibrary(/** @type {any} */ (next)))
          window.dispatchEvent(new CustomEvent(events[next]));
      }, 0);
      return true;
    }
  };
})();
/* Merge review R1: UI layering and P7.39 demand share one cancellation owner.
   Re-read the adapter after preparation; a later click/session/stop wins. */
/* LR7: material voices use a single, explicit selection policy for
   global library tracks and Session-owned Loop-Rec takes. This function
   never infers an additive action merely because other voices are active. */
/* LRF1: canonical Material click semantics restored from LR8/L9.
   Audio assets and Session takes share this selector; the newer rolling
   algorithm is preserved. Prepare before touching the live arrangement. */
/** @param {Xen.SessionItem} entry @returns {Promise<string | null>} message for the player; empty = done, null = overtaken */
async function __xenQuickTileAction(entry, { shift = false, params = /** @type {Record<string, any>} */ ({}), update = /** @type {(...args: any[]) => any} */ (() => {}) } = {}) {
  __XenQuick.cancelActivation();
  const material = entry.kind === "material";
  const adapter = material ? __XenQuick.adapters.get("material") : null;
  const isPrimary = material && adapter?.selected === entry.id;
  const intent = __xenQuickMaterialClickIntent({
    kind: entry.kind,
    shift,
    isSecondary: material && __XenMaterialLayers.has(entry.id),
    isPrimary
  });
  const unavailable = () => entry.name + " is no longer available.";
  const selectOnly = () =>
    __XenQuick.performPrepared(entry, () => {
      if (!__XenQuick.activate(entry)) return unavailable();
      __XenMaterialLayers.clear();
      __XenMaterialLayers.touch(entry.id);
      __XenMaterialPrimarySwitch.reset();
      if (!params.materialLoopActive) update({ materialLoopActive: true });
      return "";
    });
  // A disabled bus has ZERO audible voices even if old layer IDs persist.
  // Any tile press must establish one explicit source, not mutate stale extras.
  if (material && !params.materialLoopActive) return selectOnly();
  const layer = () => {
    const current = __XenQuick.adapters.get("material");
    const valid = current?.entries?.map((row) => row.id) ?? [];
    const removing = __XenMaterialLayers.has(entry.id);
    if (!__XenMaterialLayers.toggle(entry.id, valid, current?.selected)) {
      // Roll only on an explicit additive activation. Never delete the displaced asset.
      if (!shift) return "Unable to layer this material.";
      const keep = __XenMaterialLayers.rolloverKeep(
        entry.id,
        valid,
        current?.selected,
        __XenMaterialPrimarySwitch.snapshot() || !params.materialLoopActive
      );
      if (!keep || !__XenQuick.activate(entry))
        return "Unable to activate this material. Your previous voices are unchanged.";
      __XenMaterialLayers.restore(keep, valid, entry.id);
      __XenMaterialLayers.touch(entry.id);
      __XenMaterialPrimarySwitch.setMuted(false);
    }
    if (!removing) __XenMainRoomSessionBridge.enableMaterialTrack();
    return "";
  };
  if (material && intent === "toggle-secondary") {
    if (__XenMaterialLayers.has(entry.id)) return layer();
    // No phantom hidden primary when the entire Material bus was disabled.
    if (!params.materialLoopActive || !adapter?.selected) return selectOnly();
    // The primary's mute frees one of the three voices; promote the requested
    // material to primary while preserving up to two audible secondary voices.
    if (__XenMaterialPrimarySwitch.snapshot())
      return __XenQuick.performPrepared(entry, () => {
        const extras = __XenMaterialLayers.snapshot();
        if (!__XenQuick.activate(entry)) return unavailable();
        const valid = __XenQuick.adapters.get("material")?.entries?.map((row) => row.id) ?? [];
        __XenMaterialLayers.restore(extras, valid, entry.id);
        __XenMaterialLayers.touch(entry.id);
        __XenMaterialPrimarySwitch.setMuted(false);
        __XenMainRoomSessionBridge.enableMaterialTrack();
        return "";
      });
    return __XenQuick.performPrepared(entry, layer);
  }
  if (material && intent === "toggle-primary") {
    if (!params.materialLoopActive) {
      __XenMaterialPrimarySwitch.setMuted(false);
      update({ materialLoopActive: true });
    } else if (!__XenMaterialPrimarySwitch.toggle()) __XenMaterialLayers.touch(entry.id);
    return "";
  }
  if (material) return selectOnly();
  if (__XenQuickSelectableLanes[entry.kind]) {
    const view = __xenQuickSelectionView(params, entry.kind);
    const activeId = __XenQuick.adapters.get(entry.kind)?.selected;
    if (view.busOn && !view.empty && activeId === entry.id) {
      update(__xenQuickSelectionPatch(params, entry.kind, { empty: true, busOn: true }));
      return "";
    }
    if (view.empty && view.busOn && activeId === entry.id) {
      update(__xenQuickSelectionPatch(params, entry.kind, { empty: false, busOn: true }));
      __XenQuick.pulseEntry(entry.kind, entry.id);
      return "";
    }
    const result = await __XenQuick.activatePrepared(entry);
    if (result === true)
      update(__xenQuickSelectionPatch(params, entry.kind, { empty: false, busOn: true }));
    return result === null ? null : result ? "" : unavailable();
  }
  const result = await __XenQuick.activatePrepared(entry);
  return result === null ? null : result ? "" : unavailable();
}
const /** @type {Readonly<Record<string, 'rootFollowLoopActive' | 'drumActive' | 'bassActive'>>} */ __XenQuickSelectableLanes = Object.freeze({
  rootFollow: "rootFollowLoopActive",
  drum: "drumActive",
  bass: "bassActive"
});
/** @param {Partial<Xen.LiveParams>} params @param {string} kind */
function __xenQuickSelectionView(params, kind) {
  const field = __XenQuickSelectableLanes[kind];
  if (!field) return { empty: false, busOn: false };
  const saved = params?.xenQuickTileStateV1?.[kind];
  // A native player that has independently re-enabled the lane takes precedence.
  const empty = saved?.empty === true && params[field] !== true;
  return { empty, busOn: empty ? saved.busOn === true : params[field] === true };
}
/** @param {Partial<Xen.LiveParams>} params @param {string} kind @param {{ empty: boolean; busOn: boolean }} state
 * @returns {Partial<Xen.LiveParams>} */
function __xenQuickSelectionPatch(params, kind, { empty, busOn }) {
  const field = __XenQuickSelectableLanes[kind];
  return {
    [field]: !!busOn && !empty,
    xenQuickTileStateV1: {
      ...(params.xenQuickTileStateV1 ?? {}),
      [kind]: { empty: !!empty, busOn: !!busOn }
    }
  };
}
/* LR3: the material adapter is a live view, not a React render-time cache.
   Loop-Rec publishes durable audio and commits its Session Working Copy outside
   the material-library React render cycle; stale adapter entries prevent the
   second and subsequent takes from becoming playable. No global catalog write. */
/* LR9: one deletion handoff for both globally reusable and session-only material.
   Playback capacity must never silence the surviving parallel material voices. */
function __xenQuickAfterMaterialRemoved(entry, params, update) {
  const valid = __XenQuick
    .getItems()
    .filter((x) => x.kind === "material")
    .map((x) => x.id);
  __XenMaterialLayers.prune(valid);
  if (
    params.materialLoopId !== entry.id &&
    __XenQuick.adapters.get("material")?.selected !== entry.id
  )
    return;
  const remaining = __XenMaterialLayers.snapshot();
  if (remaining.length) {
    const next = remaining[0];
    __XenMaterialLayers.restore(
      remaining.filter((id) => id !== next),
      valid,
      next
    );
    __XenMaterialPrimarySwitch.setMuted(false);
    update({ materialLoopId: next, materialLoopActive: true });
  } else update({ materialLoopActive: false });
}
function __xenQuickSessionAdapterEntries(kind, baseEntries) {
  if (kind !== "material") return baseEntries;
  const ids = new Set(__XenMetaSessions.activeSessionTakeIds());
  const base = baseEntries.filter((e) => !e.sessionTake || ids.has(e.id));
  const seen = new Set(base.map((e) => e.id));
  return [
    ...base,
    ...bs().entries.filter((e) => e.sessionTake && ids.has(e.id) && !seen.has(e.id))
  ];
}
function __xenQuickEntrySame(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}
function __useQuickAdapter(kind, entries, selected, choose) {
  const ref = P.useRef();
  ref.current = { entries, selected, choose };
  P.useEffect(
    () =>
      __XenQuick.register(kind, {
        get entries() {
          return __xenQuickSessionAdapterEntries(kind, ref.current.entries);
        },
        get selected() {
          return ref.current.selected;
        },
        choose: (id) => ref.current.choose(id)
      }),
    [kind]
  );
  const announced = P.useRef(null);
  /* LIVEPATH-01: entries is a new array on every render, so this effect ran on every
   * main-room render (several per beat) and each run emitted to all Quick listeners,
   * including the session working-copy autosave. Re-announce only when the resolved
   * list really changed: same kind, same length, and every entry equal field by field
   * (adapters rebuild small {id,name,bars,...} objects on each render). */
  P.useLayoutEffect(() => {
    const current = __xenQuickSessionAdapterEntries(kind, ref.current.entries);
    const prev = announced.current;
    if (
      prev &&
      prev.kind === kind &&
      prev.list.length === current.length &&
      prev.list.every((e, i) => __xenQuickEntrySame(e, current[i]))
    )
      return;
    announced.current = { kind, list: current };
    __XenQuick.syncHotkeys(kind, current);
    if (kind === "material") __XenMaterialLayers.prune(current.map((e) => e.id));
    __XenQuick.refreshLibraries();
  }, [kind, entries]);
  P.useLayoutEffect(() => {
    if (kind === "material") {
      __XenMaterialPrimarySwitch.selectionChanged(selected);
      __XenMaterialLayers.dropPrimary(selected);
      __XenMaterialLayers.notePrimary(selected);
    }
    __XenQuick.setSelected(kind, selected);
  }, [kind, selected]);
}
function __useQuickActive(kind, id, name, open = true, onClose) {
  const close = P.useRef(onClose);
  close.current = onClose;
  P.useEffect(() => {
    if (!open) return;
    if (["material", "rootFollow"].includes(kind)) __XenStarterMaterial.request(kind);
    __XenQuick.setActive({ kind, id: String(id ?? ""), name: String(name ?? "") }, () =>
      close.current?.()
    );
    return () => {
      if (__XenQuick.snapshot().active?.kind === kind) __XenQuick.setActive(null);
    };
  }, [kind, id, name, open]);
  P.useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      document
        .querySelector('[data-xen-header-menu="' + kind + '"]')
        ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [kind, open]);
}
function __QuickBadge({ kind, id }) {
  const s = P.useSyncExternalStore(__XenQuick.subscribe, __XenQuick.snapshot, __XenQuick.snapshot);
  return s.items.some((e) => e.kind === kind && e.id === String(id))
    ? u.jsx("span", {
        className: "xen-quick-badge",
        title: "Added to Quick Access",
        children: __XenQuick.icons[kind]
      })
    : null;
}
// Bind to the existing library's operations, not a second ordering model.
const __XenQuickDragBindings = new WeakMap();
/* COLOR-CODE-MENUS-01: the entries of the own menus (Material Track, Root Follow Loop, Drums, Bass, Fretboard) show the colour
   code their Quick Rack card has (session colour of the live session, else song-part colours): a band on the left in the
   border colour, a hint of the card colour behind. No colour code: untouched. Quick Rack / Meta tiles colour themselves. */
function __xenApplyColorCode(/** @type {HTMLElement} */ node, kind, id, name) {
  if (!node || node.closest?.(".xen-quick-tile,.xen-meta-tile")) return;
  let c = {};
  try {
    // a Fretboard entry in the session is an instance of a grid mode: the menu row (mode id) takes the colour of its first instance
    const live =
      kind === "grid"
        ? __XenQuick.getItems().find((x) => x.kind === "grid" && String(x.id) === id)
        : null;
    c = __xenQuickTint(live || { kind, id, name });
  } catch {}
  if (c && c.border) {
    node.dataset.xenColorCode = "true";
    node.style.setProperty("--xen-code-border", c.border);
    node.style.setProperty("--xen-code-bg", c.background || c.border);
  } else if (node.dataset.xenColorCode) {
    delete node.dataset.xenColorCode;
    node.style.removeProperty("--xen-code-border");
    node.style.removeProperty("--xen-code-bg");
  }
}
function __quickProps(kind, id, name, sort) {
  return {
    draggable: false,
    ref: (node) => {
      if (node) {
        __XenQuickDragBindings.set(node, sort);
        __xenApplyColorCode(node, kind, String(id), String(name));
      }
    },
    "data-xen-quick-kind": kind,
    "data-xen-quick-id": String(id),
    "data-xen-quick-name": String(name),
    title: String(name) + " · drag to Quick Access"
  };
}
/* N13: Material Track and Root Follow Loop share these nine direct slot hotkeys.
   Hotkeys apply to playlist positions, not permanent track IDs. */
const __XenLoopHotkeys = Object.freeze(["A", "S", "D", "F", "G", "H", "J", "K", "L"]);
function __XenLoopKey(index) {
  return Number.isInteger(index) && index >= 0 && index < __XenLoopHotkeys.length
    ? " (" + __XenLoopHotkeys[index] + ")"
    : "";
}
/* N19: preserve N14/N17 design; pointer gestures and hover share the visible left landing surface. */
const __XenQuickHelpText = "Drag an item to Quick Access for faster access.";
/* P7.37 H1: the four timed Quick Access kinds show their real library bar count.
   Reuse the owning adapter's metadata; do not store stale timing in session tiles.
   A missing count remains unknown rather than being guessed from the tuning or BPM. */
/** @param {any} record @returns {number | null} */
function __xenTimedBarsFromRecord(record) {
  if (!record || typeof record !== "object") return null;
  const values = [
    record.bars,
    record.barCount,
    record.loopBars,
    record.durationBars,
    record.loopComposer?.bars,
    record.composer?.bars,
    record.pattern?.bars,
    record.material?.bars,
    record.config?.bars
  ];
  for (const raw of values) {
    const n = Number(raw);
    if (
      raw !== undefined &&
      raw !== null &&
      raw !== "" &&
      Number.isInteger(n) &&
      n >= 1 &&
      n <= 1024
    )
      return n;
  }
  return null;
}
/** @param {Xen.SessionItem | null | undefined} entry */
function __xenQuickHasBassGrid(entry) {
  return (
    entry?.kind === "grid" &&
    entry.gridProfile?.bassEnabled === true &&
    entry.gridProfile?.bassConfig?.bassUsesGrid !== false
  );
}
/** @param {Xen.SessionItem | null | undefined} entry */
function __xenQuickBassGridFlag(entry) {
  return __xenQuickHasBassGrid(entry)
    ? u.jsx("span", { className: "xen-bass-grid-flag", "aria-hidden": true })
    : null;
}
/** @param {Xen.SessionItem | null | undefined} entry */
function __xenMaterialDisplayName(entry) {
  if (entry?.kind !== "material" || typeof entry.id !== "string") return String(entry?.name ?? "");
  try {
    return String(bs().entries.find((row) => row.id === entry.id)?.name ?? entry.name ?? "");
  } catch {
    return String(entry.name ?? "");
  }
}
/* SONG-PART-TAGS-01/02: colour code of an entry (any kind whose title ends with a song-part designation " · A1b", e.g. a Material
   Track, Root Follow Loop or Pink Track sent from the Wave Editor): by default the part colours – card body (background) = main
   rubric (the kind's colour), border = sub rubric (section / repetition; one colour = twice the same). A session colour set in the
   Meta-Menu overrides per channel. The session colours live only in the sessions, never in the library entry. */
/** @param {Xen.SessionItem | null | undefined} entry */
function __xenPartCardColors(entry) {
  if (typeof __XenSongPartTint === "undefined" || !entry) return {};
  const name =
    entry.kind === "material" ? __xenMaterialDisplayName(entry) : String(entry.name ?? "");
  return __XenSongPartTint.cardColors(name);
}
/** @param {Xen.SessionItem | null | undefined} entry */
function __xenQuickTint(entry) {
  const session =
    typeof __XenMetaSessions !== "undefined" ? __XenMetaSessions.liveItemColor(/** @type {Xen.SessionItem} */ (entry)) : {};
  return { ...__xenPartCardColors(entry), ...session };
}
/* the Meta-Menu editor: the draft session's colour over the part colours */
/** @param {Xen.SessionItem | null | undefined} entry */
function __xenMetaItemTint(entry) {
  const session =
    typeof __XenMetaSessions !== "undefined" && entry ? __XenMetaSessions.itemColor(entry) : {};
  return { ...__xenPartCardColors(entry), ...session };
}
/** @param {Xen.SessionItem} entry */
function __xenQuickEntryTitle(entry) {
  if (entry.kind === "grid")
    return (
      entry.name +
      " · " +
      (__xenQuickGridPatternShort(entry) === "CUS"
        ? "Custom Mute Pattern (base: " + __xenGridModeName(entry.gridProfile?.modeId) + ")"
        : __xenGridModeName(entry.gridProfile?.modeId)) +
      (entry.gridProfile?.bassEnabled ? " · Bass Grid" : "")
    );
  const timed = ["material", "rootFollow", "drum", "bass"].includes(entry.kind);
  if (!timed) return entry.name;
  const adapter = __XenQuick.adapters.get(entry.kind);
  const current = adapter?.entries?.find((x) => String(x.id) === String(entry.id));
  const bars = __xenTimedBarsFromRecord(current) ?? __xenTimedBarsFromRecord(entry);
  return (
    __xenMaterialDisplayName(entry) +
    (bars === null ? "" : " · " + bars + " " + (bars === 1 ? "bar" : "bars"))
  );
}
/* Saved Meta Sessions have a stable stored order. Navigation wraps but never
   activates an empty/nonexistent slot, and does not edit a draft by itself. */
/* P7.38.17: Session controls have a universal five-tile minimum baseline.
   The longest single column in ANY saved session controls the common grid
   height, regardless of which session is open. Current unsaved quick tiles
   may extend the height temporarily without mutating any stored session. */
function __xenQuickGlobalRows(/** @type {Xen.SessionPalette[] | null} */ savedSessions, /** @type {Xen.SessionItem[]} */ liveItems) {
  let maximum = 5;
  const inspect = (/** @type {Xen.SessionItem[]} */ items) => {
    if (!Array.isArray(items)) return;
    const /** @type {Record<string, number>} */ counts = { grid: 0, material: 0, rootFollow: 0, drum: 0, bass: 0 };
    for (const item of items)
      if (item && Object.prototype.hasOwnProperty.call(counts, item.kind)) counts[item.kind]++;
    for (const n of Object.values(counts)) maximum = Math.max(maximum, n);
  };
  for (const session of Array.isArray(savedSessions) ? savedSessions : []) inspect(session?.items);
  inspect(liveItems);
  return maximum;
}
/* Existing CSS: 34px tile minimum-height, 5px vertical inter-tile gap. */
/** @param {number} rows */
function __xenQuickRowsPx(rows) {
  return 34 * Math.max(5, rows) + 5 * (Math.max(5, rows) - 1);
}
/** @param {Pick<Xen.SessionState, 'saved' | 'activePalette'> | null | undefined} meta @param {number} step */
function __xenMetaNeighbor(meta, step) {
  const rows = meta?.saved ?? [];
  if (rows.length < 2) return null;
  const index = rows.findIndex((row) => row.id === meta?.activePalette?.id);
  return rows[
    index < 0
      ? step < 0
        ? rows.length - 1
        : 0
      : (index + (step < 0 ? -1 : 1) + rows.length) % rows.length
  ];
}
/* P7.38.15: Quickrack permanently right-docked; expanded points outward, collapsed inward. */
function __xenQuickCollapseArrow(collapsed) {
  return collapsed ? "<" : ">";
}
/* P7.39.27: Compact, vertical lane alignment rows.
   Each Material entry is an independent channel. The existing canonical
   volume/pan owners remain in use. Until true time-preserving pitch DSP
   is connected, PCM and hybrid Root Follow Pitch are explicitly disabled.
   Never implement them by modifying AudioBufferSourceNode.playbackRate. */
// Sample the audio-owned polynomial at the AudioContext clock, including while dragging.
/** Where it is at `audioNow`. @param {import('../ts/live/materialPlayer').NudgeMotion} m @param {number} audioNow @returns {import('../ts/live/materialPlayer').NudgeMotion} */
function __xenNudgeSample(m, audioNow) {
  const k = m.curve;
  if (!m.active || m.feel === "hard" || !k) return m;
  const elapsed = Math.max(
      0,
      Math.min(k.duration, k.elapsed + Math.max(0, audioNow - m.audioTime))
    ),
    u = elapsed / k.duration;
  const phase =
    elapsed === k.duration
      ? k.end
      : k.c0 + u * (k.c1 + u * (k.c2 + u * (k.c3 + u * (k.c4 + u * k.c5))));
  const rate =
    elapsed === k.duration
      ? 1
      : 1 +
        (k.beat / k.duration) *
          (k.c1 + u * (2 * k.c2 + u * (3 * k.c3 + u * (4 * k.c4 + 5 * u * k.c5))));
  return { ...m, phase, rate };
}
/* DJ-SEEK-01: Mixing Desk bar / segment jumps leave whole room bars (4 beats) in a material's phase offset.
   The Quick Rack nudge (±2 beats) edits and shows only the fine part around that bar offset. */
/** @param {number} att */
function __xenNudgeCoarse(att) {
  const a = Number(att) || 0;
  return Math.sign(a) * 4 * Math.floor((Math.abs(a) + 2 - 1e-9) / 4);
}
/** @param {import('../ts/live/materialPlayer').NudgeMotion} m @param {number} scope */
function __xenNudgeGeometry(m, scope) {
  const span = Math.max(0.001, Number(scope) || 0.25),
    x = (attack) => Math.max(0, Math.min(100, 50 + (50 * attack) / span));
  const applied = x(-m.phase),
    target = x(-m.target),
    delta = m.rate - 1;
  const intensity = Math.max(0, Math.min(1, Math.abs(delta) / (delta < 0 ? 0.5 : 1)));
  const bend = intensity * intensity * intensity * (10 + intensity * (-15 + 6 * intensity));
  const lift = m.feel === "hard" ? 0 : 4.5 * bend * (delta < 0 ? 1 : -1),
    y = 8.5 + lift,
    distance = target - applied;
  return {
    applied,
    target,
    intensity,
    top: 5 + lift,
    path:
      "M " +
      applied +
      " " +
      y +
      " C " +
      (applied + distance / 3) +
      " " +
      y +
      " " +
      (applied + (distance * 2) / 3) +
      " " +
      (8.5 + lift / 2) +
      " " +
      target +
      " 8.5"
  };
}
/** @param {{ id: string; scope: number }} props */
function __XenNudgeMotion({ id, scope }) {
  const root = P.useRef(/** @type {HTMLSpanElement | null} */ (null));
  P.useEffect(() => {
    let raf = 0,
      /** @type {BaseAudioContext | null | undefined} */ clock = null,
      closed = false;
    function draw() {
      raf = 0;
      if (closed || !root.current) return;
      const m = __XenNudgeFeedback.get(id),
        nextClock = __XenNudgeFeedback.context(id);
      if (clock !== nextClock) {
        clock?.removeEventListener?.("statechange", kick);
        clock = nextClock;
        clock?.addEventListener?.("statechange", kick);
      }
      const sampled = __xenNudgeSample(m, clock?.currentTime ?? m.audioTime),
        coarse = __xenNudgeCoarse(__XenMaterialVoiceMix.get(id).att);
      const view = coarse
          ? { ...sampled, phase: sampled.phase + coarse, target: sampled.target + coarse }
          : sampled,
        g = __xenNudgeGeometry(view, scope),
        visible = m.live && m.active;
      root.current.dataset.motion = visible ? (view.rate < 1 ? "brake" : "push") : "rest";
      root.current.dataset.feel = m.feel;
      const dot = /** @type {HTMLElement} */ (root.current.querySelector("i")),
        svg = /** @type {HTMLElement} */ (root.current.querySelector("svg")),
        path = /** @type {HTMLElement} */ (root.current.querySelector("path"));
      dot.style.left = g.applied + "%";
      dot.style.top = g.top + "px";
      dot.style.opacity = visible ? "1" : "0";
      svg.style.opacity = visible && m.feel !== "hard" ? String(0.15 + 0.8 * g.intensity) : "0";
      path.setAttribute("d", g.path);
      if (visible && clock?.state === "running") raf = requestAnimationFrame(draw);
    }
    function kick() {
      if (!closed && !raf) draw();
    }
    const off = __XenNudgeFeedback.subscribe(id, kick);
    kick();
    return () => {
      closed = true;
      off();
      if (raf) cancelAnimationFrame(raf);
      clock?.removeEventListener?.("statechange", kick);
    };
  }, [id, scope]);
  return u.jsxs("span", {
    ref: root,
    className: "xen-nudge-motion",
    "aria-hidden": true,
    "data-motion": "rest",
    "data-feel": "soft",
    children: [
      u.jsx("svg", {
        className: "xen-nudge-arc",
        viewBox: "0 0 100 17",
        preserveAspectRatio: "none",
        style: { opacity: 0 },
        children: u.jsx("path", { d: "M 50 8.5 L 50 8.5" })
      }),
      u.jsx("i", { className: "xen-nudge-applied", style: { left: "50%", top: 5, opacity: 0 } })
    ]
  });
}

/* N3.3: a fifth, visually projecting tile row is NOT a fifth layout row.
   Portal keeps controls visible outside the scrolling register, without margin hacks. */
function __XenNudgeOptions({ id, owner, mode, feel }) {
  const [anchor, setAnchor] = P.useState(null);
  P.useLayoutEffect(() => {
    const row = [...document.querySelectorAll(".xen-lane-row[data-xen-lane-id]")].find(
      (node) => node.dataset.xenLaneId === id
    );
    if (!row) return;
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = row.getBoundingClientRect();
        setAnchor((old) =>
          old &&
          Math.abs(old.left - (rect.right - 3)) < 0.15 &&
          Math.abs(old.top - (rect.bottom - 3)) < 0.15
            ? old
            : { left: rect.right - 3, top: rect.bottom - 3 }
        );
      });
    };
    measure();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (row instanceof Element) observer?.observe(row);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [id]);
  if (!anchor || typeof document === "undefined") return null;
  return ao.createPortal(
    u.jsxs("div", {
      className: "xen-lane-nudge-options",
      style: { left: anchor.left, top: anchor.top },
      "aria-label": owner + " Nudge motion settings",
      children: [
        u.jsx("button", {
          type: "button",
          className: "xen-lane-window-toggle xen-lane-nudge-mode",
          "aria-label": owner + " Nudge mode",
          onClick: () => __XenMaterialVoiceMix.setMode(id, mode === "vinyl" ? "granular" : "vinyl"),
          children: mode === "vinyl" ? "Vinyl" : "Granular"
        }),
        u.jsx("button", {
          type: "button",
          className: "xen-lane-window-toggle xen-lane-nudge-feel",
          "aria-label": owner + " Nudge feel",
          "aria-pressed": feel === "soft",
          onClick: () => __XenMaterialVoiceMix.setFeel(id, feel === "hard" ? "soft" : "hard"),
          children: feel === "hard" ? "Hard" : "Soft"
        })
      ]
    }),
    document.body
  );
}
/* Four parameter windows share one renderer. Volume/Pan zoom around a stable
   selected value; Pitch/Nudge preserve their existing symmetric pitch/beat range. */
function __XenLevelWindowBounds(min, max, value, vertical, center) {
  const lo = Number(min),
    hi = Number(max),
    full = Math.max(0, hi - lo);
  const t = Math.max(-1, Math.min(1, Number(vertical) || 0));
  const span = full * Math.pow(2, -3.5 * (1 - t));
  const anchor = Number.isFinite(center) ? center : Number(value) || 0;
  const left = Math.max(lo, Math.min(hi - span, anchor - span / 2));
  return { min: left, max: left + span };
}
