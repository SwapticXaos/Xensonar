/* P4C1: one control-side handoff, engine-specific preparation and cost units.
   No clock, voice queue, AudioContext, DSP, or persistent PCM is owned here. */
function assertInstrumentPreparationActive(/** @type {AbortSignal | undefined} */ signal) {
  if (signal?.aborted) throw Object.assign(new Error('Instrument preparation cancelled'), {name: 'AbortError'});
}
/* Yield only on the control thread while assembling a large offline graph.
   This does not change musical timestamps or render-thread scheduling. */
async function yieldMelodicPreparation(/** @type {AbortSignal | undefined} */ signal) {
  assertInstrumentPreparationActive(signal);
  await new Promise(resolve => setTimeout(resolve, 0));
  assertInstrumentPreparationActive(signal);
}
function instrumentPreparationSelection(request) {
  const composer = request.composer;
  if (!composer || !Array.isArray(composer.tracks) || !Array.isArray(composer.notes)) throw new Error('Invalid instrument preparation request');
  const tracks = new Map(composer.tracks.map(track => [track.id, track]));
  const selected = new Set(request.trackIds ?? []);
  const notes = request.drumPreviewOnly ? [] : composer.notes.filter(note => {
    const track = tracks.get(note.trackId);
    return track && track.enabled !== false && (request.noteId ? note.id === request.noteId : selected.has(track.id)) &&
      !composer.pitchSteps?.[uD(composer, note)]?.muted;
  });
  const usedTracks = new Set(notes.map(note => note.trackId));
  // Only the source-loading view is narrowed. The transport/render request keeps
  // its complete composition, bar geometry, per-note tuning and loop lengths.
  return {...request, composer: {...composer, tracks: composer.tracks.filter(track => usedTracks.has(track.id)), notes}};
}
function nodalPreparationResources(plan, /** @type {number} */ sampleRate) {
  const nodes = plan.nodes?.length ?? 0;
  const liveCost=nodalLivePlanCosts(plan,sampleRate);
  return Object.freeze({engine: 'nodal', context: 'melodic-preparation', representation: 'compiled-plan',
    physicalVoicesPerNote: 1, nodeCount: nodes, nonlinearNodeCount: plan.nonlinearNodes?.length ?? 0,
    dsp: Object.freeze({unit: 'nodal-plan', units: plan.cost}),
    // Engine-specific live costs, reported separately; these numbers are NOT summed
    // with C11 complexity or used to raise any admission limit.
    surfaceDsp: Object.freeze({unit: 'nodal-surface', units: liveCost.attack,
      tailUnits:liveCost.tail,costModel:liveCost.model}),
    sampleRate});
}
function entrophonPreparationResources(source, sampleRate) {
  const materials = new Set([...source.noteBuffers.values()].map(item => item.buffer));
  let frames = 0, bytes = 0;
  for (const buffer of materials) { frames += buffer.length; bytes += buffer.length * buffer.numberOfChannels * 4; }
  return Object.freeze({engine: 'entrophon', context: 'melodic-preparation', representation: 'prepared-pcm',
    physicalVoicesPerNote: 1, dsp: Object.freeze({unit: 'c11-preparation', units: null}),
    // A prepared note plays one AudioBufferSource. Its preparation cost does
    // not claim to be the live C11 cost of the same instrument.
    noteCount: source.noteBuffers.size, uniqueBuffers: materials.size, frames, pcmBytes: bytes, sampleRate});
}
const __XenInstrumentSourceAdapters = Object.freeze([
  Object.freeze({engine: 'nodal', prefix: 'nodal:', representation: 'compiled-plan',
    prepare: (request, sources) => nodalLoadMelodicSources(request, sources),
    resources: (source, /** @type {number} */ rate) => nodalPreparationResources(source.plan, rate)}),
  Object.freeze({engine: 'entrophon', prefix: 'entrophon:', representation: 'prepared-pcm',
    prepare: (request, sources, /** @type {AudioContext} */ ctx) => prepareEntrophonMelodicSources(request, sources, ctx),
    resources: entrophonPreparationResources})
]);
function releasePreparedInstrumentSources(sources) {
  if (!sources) return;
  for (const source of sources.values()) if (source.kind === 'entrophon') source.noteBuffers.clear();
  sources.clear();
}
async function prepareMelodicInstrumentSources(request, /** @type {AudioContext} */ ctx, initialSources = new Map()) {
  assertInstrumentPreparationActive(request.signal);
  if (!Number.isFinite(ctx?.sampleRate) || ctx.sampleRate < 8000 || ctx.sampleRate > 192000) throw new Error('Invalid instrument preparation sample rate');
  const scoped = instrumentPreparationSelection(request);
  const sources = new Map(initialSources);
  // A failed replacement must not clear buffers belonging to an older caller.
  for (const [id, source] of sources) if (source.kind === 'entrophon') sources.set(id, {...source, noteBuffers: new Map(source.noteBuffers)});
  const wanted = new Set();
  for (const track of scoped.composer.tracks) for (const note of scoped.composer.notes) if (note.trackId === track.id) wanted.add(yW(track, note));
  try {
    for (const adapter of __XenInstrumentSourceAdapters) {
      if (![...wanted].some(id => typeof id === 'string' && id.startsWith(adapter.prefix))) continue;
      assertInstrumentPreparationActive(request.signal);
      // Existing engine adapters own their workers, validation and cleanup.
      await adapter.prepare(scoped, sources, ctx);
      assertInstrumentPreparationActive(request.signal);
      for (const id of wanted) if (typeof id === 'string' && id.startsWith(adapter.prefix) && sources.get(id)?.kind !== adapter.engine) throw new Error('Instrument source not prepared: ' + id);
    }
    for (const [id, source] of sources) {
      const adapter = __XenInstrumentSourceAdapters.find(item => id.startsWith(item.prefix));
      if (adapter) sources.set(id, {...source, resources: adapter.resources(source, ctx.sampleRate)});
    }
    return sources;
  } catch (error) { releasePreparedInstrumentSources(sources); throw error; }
}
/** @param {Xen.RenderRequest} request @param {AudioContext} ctx @returns {Promise<Xen.InstrumentBank>} */
async function loadMelodicInstrumentSources(request, ctx) {
  assertInstrumentPreparationActive(request.signal);
  const scoped = instrumentPreparationSelection(request), presets = new Set();
  const tracks = new Map(scoped.composer.tracks.map(track => [track.id, track]));
  for (const note of scoped.composer.notes) {
    const preset = yW(tracks.get(note.trackId), note);
    if (typeof preset === 'string' && preset.startsWith('sample:')) presets.add(preset);
  }
  const samples = await Promise.all([...presets].map(async preset => {
    assertInstrumentPreparationActive(request.signal);
    const sampleId = preset.slice(7), item = await pg(sampleId, ctx);
    assertInstrumentPreparationActive(request.signal);
    return item ? [preset, {kind: 'sample', sampleId, baseHz: item.baseHz, baseHzSource: item.baseHzSource,
      tempoPitchLinked: item.tempoPitchLinked, playbackDurationSec: item.playbackDurationSec,
      volumeEnvelope: item.volumeEnvelope ? Zr(item.volumeEnvelope) : null,
      pitchEnvelope: item.pitchEnvelope ? Zr(item.pitchEnvelope) : null, buffer: item.buffer}] : null;
  }));
  assertInstrumentPreparationActive(request.signal);
  const bank = await prepareMelodicInstrumentSources(scoped, ctx, new Map(/** @type {[any, any][]} */ (samples.filter(Boolean))));
  await __mlPrepareLive(scoped, bank, ctx.sampleRate);
  return bank;
}

// These are the Live Room catalogues. Opening the composer never instantiates a synth.
function __mlLiveGroups() {
  return [__XenHolomorph, __XenSchwebwerk, __XenPsyLab].map(provider => {
    const options = provider.entries().map(({value, label, hint, originLabel}) =>
      ({id: value, label, hint, originLabel}));
    return {id: provider.PREFIX, label: options[0]?.originLabel || provider.PREFIX, options};
  }).filter(group => group.options.length);
}
function __mlLiveId(id) {
  return typeof id === 'string' && /^(holomorph|schwebwerk|psylab):/.test(id);
}
function __mlLivePatch(id) {
  if (id.startsWith('holomorph:')) {
    const h = __XenHolomorph.load(), values = h.library.params(id);
    if (values) return {params:h.holoParams(values), grid:h.grid()};
  } else if (id.startsWith('schwebwerk:')) {
    const s = __XenSchwebwerk.load(), sound = s.sounds.current(id);
    if (sound) return {params:s.host.melodicParams(sound.params)};
  } else {
    const host = __XenPsyLab.host(), sound = host?.find(id);
    if (sound) return {params:sound.params, res:host.currentRes()};
  }
  throw Error('Melodic Loop — missing Live sound ' + id);
}

// One engine per track and patch. Overlapping notes share its resonances and voice budget.
// Worklet dependencies are passed explicitly, as in the two Live worklets.
function __mlPhraseProcessor(create, holo) {
  class Phrase extends AudioWorkletProcessor {
    constructor(options) {
      super();
      const p = options.processorOptions;
      this.events = p.script;
      this.cursor = 0;
      if (holo) {
        this.engine = create(sampleRate, p.ranges);
        this.engine.setAll(p.params, true);
        this.engine.setDegree(p.degree);
        this.engine.setRise(p.rise);
      } else {
        const M = create();
        this.engine = new M.Engine(sampleRate);
        this.engine.set(p.params);
      }
    }
    process(inputs, outputs) {
      const [left,right] = outputs[0], end = currentFrame + left.length;
      let frame = currentFrame;
      while (frame < end) {
        const event = this.events[this.cursor];
        if (event && event.f <= frame) {
          const m = event.m;
          if (m.t === 'off') this.engine.noteOff(m.id);
          else if (holo) this.engine.noteOn(m.id,m.hz,m.vel,m.kin);
          else this.engine.noteOn(m.id,m.hz,m.vel);
          this.cursor++;
          continue;
        }
        const next = event ? Math.min(end,event.f) : end;
        const a = frame-currentFrame, b = next-currentFrame;
        if (holo) this.engine.render(left.subarray(a,b),right.subarray(a,b),b-a);
        else this.engine.render(left,right,a,b);
        frame = next;
      }
      return true;
    }
  }
  registerProcessor('xen-phrase',Phrase);
}
async function __mlPrepareLive(request, bank, rate) {
  const c = request.composer, groups = new Map();
  for (const note of c.notes) {
    const track = c.tracks.find(t => t.id === note.trackId);
    const id = yW(track,note);
    if (!__mlLiveId(id)) continue;
    const key = JSON.stringify([track.id,id,note.carrierVoicePan,note.carrierVoiceVolume]);
    if (!groups.has(key)) groups.set(key,{id,notes:[]});
    groups.get(key).notes.push(note);
  }
  if (!groups.size) return;
  const step = lD(request)/iD(c);
  for (const {id,notes} of groups.values()) {
    assertInstrumentPreparationActive(request.signal);
    notes.sort((a,b) => Ax(c,a)-Ax(c,b));
    const patch = __mlLivePatch(id), origin = Ax(c,notes[0]);
    const holo = id.startsWith('holomorph:') ? __XenHolomorph.load() : null;
    if (!bank.has(id)) bank.set(id,{kind:'live',noteBuffers:new Map()});
    const instrument = bank.get(id);
    const script = [];
    let last = 0;
    for (const [i,note] of notes.entries()) {
      const hz = m9e(c,note,instrument);
      const f = Math.round((Ax(c,note)-origin)*step*rate);
      const off = f + Math.max(1,Math.round(F$(c,note)*step*rate));
      const kin = holo?.holoKin(patch.grid,holo.holoNearest(patch.grid,hz),patch.params);
      script.push({f,m:{t:'on',id:i+1,hz,vel:note.velocity ?? .8,kin}}, {f:off,m:{t:'off',id:i+1}});
      last = Math.max(last,off);
    }
    script.sort((a,b)=>a.f-b.f);
    const ctx = new OfflineAudioContext(2,last+rate,rate);
    let name = 'xen-phrase';
    const options = {...patch,script};
    if (id.startsWith('psylab:')) {
      name = 'xen-psylab-v1';
      await __XenPsyLab.host().loadModule(ctx);
    } else {
      const factory = holo ? holo.kernel : __XenSchwebwerk.load().host.melodicEngine;
      if (holo) Object.assign(options,{ranges:holo.ranges},holo.holoTuning(patch.grid,patch.params));
      await __xenAddWorkletModule(ctx,'('+__mlPhraseProcessor.toString()+')('+factory.toString()+','+!!holo+')');
    }
    assertInstrumentPreparationActive(request.signal);
    const node = new AudioWorkletNode(ctx,name,{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:options});
    try {
      node.connect(ctx.destination);
      const failed = new Promise((_,reject) => { node.onprocessorerror = () => reject(Error('Melodic Loop render failed: '+id)); });
      const buffer = await Promise.race([ctx.startRendering(),failed]);
      assertInstrumentPreparationActive(request.signal);
      // Taper only the end of the extra release second, never the loop seam.
      const fade = Math.ceil(rate*.01);
      for (let ch=0;ch<buffer.numberOfChannels;ch++) {
        const data = buffer.getChannelData(ch);
        for (let i=0;i<fade;i++) data[data.length-1-i] *= i/fade;
      }
      instrument.noteBuffers.set(notes[0].id,{buffer,durationSec:buffer.duration});
    } finally { node.disconnect(); node.onprocessorerror = null; }
  }
}
function __mlLivePatches(request) {
  const ids = new Set();
  const tracks = new Map(request.composer.tracks.map(track=>[track.id,track]));
  for (const note of request.composer.notes) {
    if (request.noteId ? note.id!==request.noteId : !request.trackIds.includes(note.trackId)) continue;
    const track = tracks.get(note.trackId);
    if (!track || track.enabled===false) continue;
    const id = yW(track,note);
    if (__mlLiveId(id)) ids.add(id);
  }
  return [...ids].map(id=>[id,__mlLivePatch(id)]);
}
