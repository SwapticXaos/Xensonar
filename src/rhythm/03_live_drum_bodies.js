/**
 * Live Room — Procedural Drum Body Voices & Kit Articulation
 *
 * Part of js-010-main-bundle. Synthesizes acoustic/electronic drum body hits,
 * kit character shaping, accent dynamics, and velocity-mapped transient voices.
 */

/* F3.56.27: finite PCM bodies share the original recipes, noise and audio bus.
 * Preparation is serial and deferred; a cache miss always sounds via the original synth.
 * Hi-hat output envelopes stay live so choke remains the original AudioParam operation. */
const __drumLiveMachines = new WeakMap();
let __f53ActiveLiveDrumMachine = null;
if (typeof window !== "undefined")
  window.addEventListener("xensonar:melodic-sample-library-updated", (ev) => {
    const machine = __f53ActiveLiveDrumMachine;
    if (!machine) return;
    machine.invalidateSample(ev?.detail?.sampleId);
    const grid = __mlSharedDrumMachine.liveEdit?.grid || __mlSharedDrumMachine.snapshot?.exported;
    void machine.prepareSamples(grid).catch(() => {});
  });
const __drumBodyQueue = new Map();
let __drumBodyWorker = false,
  __drumLiveBuildHold = 0;
function __drumPumpBodies() {
  if (__drumBodyWorker || !__drumBodyQueue.size) return;
  __drumBodyWorker = true;
  const run = async () => {
    if (__drumLiveBuildHold) {
      setTimeout(run, 40);
      return;
    }
    const [ticket, job] = __drumBodyQueue.entries().next().value;
    __drumBodyQueue.delete(ticket);
    try {
      if (job.ctx.state !== "closed") await job.build();
    } catch (error) {
      job.fail(error);
    } finally {
      __drumBodyWorker = false;
      __drumPumpBodies();
    }
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(run, { timeout: 600 });
  else setTimeout(run, 24);
}
function D9(ctx, bus) {
  if (typeof ctx.startRendering === "function") return __drumLegacySynth(ctx, bus);
  let destinations = __drumLiveMachines.get(ctx);
  if (!destinations) {
    destinations = new WeakMap();
    __drumLiveMachines.set(ctx, destinations);
  }
  const previous = destinations.get(bus);
  if (previous) {
    __f53ActiveLiveDrumMachine = previous;
    return previous;
  }
  const noise = r2e(ctx),
    noiseTable = noise.getChannelData(0),
    cache = new Map(),
    pending = new Set(),
    failed = new Set();
  const diagnostics = {
    hits: 0,
    misses: 0,
    compiled: 0,
    compileErrors: 0,
    activeVoices: 0,
    peakVoices: 0,
    cacheBytes: 0
  };
  let group = null,
    openHat = null;
  // Only cold voices use the factory facade; warm voices create at most three nodes.
  const facade = { sampleRate: ctx.sampleRate };
  for (const method of [
    "createBuffer",
    "createBufferSource",
    "createOscillator",
    "createGain",
    "createBiquadFilter",
    "createWaveShaper",
    "createStereoPanner"
  ]) {
    if (typeof ctx[method] !== "function") continue;
    facade[method] = (...args) => {
      const node = ctx[method](...args);
      if (group && method !== "createBuffer") group.push(node);
      return node;
    };
  }
  const legacy = __drumLegacySynth(facade, bus, noise, true, ctx);
  void __XenLiveVoiceHost.prepare(ctx);
  const retire = (nodes, voice) => {
    diagnostics.activeVoices++;
    diagnostics.peakVoices = Math.max(diagnostics.peakVoices, diagnostics.activeVoices);
    const sources = nodes.filter(
      (node) => typeof node.start === "function" && typeof node.stop === "function"
    );
    let left = sources.length,
      done = false;
    const disconnect = () => {
      if (done) return;
      done = true;
      for (const node of nodes)
        try {
          node.disconnect();
        } catch {}
      diagnostics.activeVoices--;
      if (openHat === voice) openHat = null;
    };
    const ended = () => {
      if (--left > 0) return;
      // Cached buffers already contain the filter tail; legacy graphs retain the compiler's tail margin.
      if (voice?.cached) disconnect();
      else setTimeout(disconnect, 500);
    };
    for (const source of sources) source.addEventListener("ended", ended, { once: true });
    if (!sources.length) disconnect();
  };
  const queue = (key, voice, level, kit, style) => {
    if (pending.has(key) || failed.has(key) || typeof OfflineAudioContext !== "function") return;
    const recipe = PIe({ voice, level, kit, style });
    if (!recipe) return;
    const ticket = {};
    pending.add(key);
    const job = {
      ctx,
      fail: () => {
        pending.delete(key);
        failed.add(key);
        diagnostics.compileErrors++;
        if (failed.size > 128) failed.delete(failed.values().next().value);
      },
      build: async () => {
        const body = await VIe(
          recipe.kind === "hat" ? { ...recipe, liveOutputEnvelope: true } : recipe,
          { sampleRate: ctx.sampleRate, noiseTable }
        );
        if (ctx.state === "closed") {
          pending.delete(key);
          return;
        }
        const buffer = ctx.createBuffer(1, body.samples.length, ctx.sampleRate);
        buffer.copyToChannel(body.samples, 0);
        if (typeof globalThis.__xenSealAudioBuffer === "function")
          globalThis.__xenSealAudioBuffer(buffer, 1);
        const bytes = buffer.length * 4;
        cache.set(key, { buffer, recipe });
        diagnostics.cacheBytes += bytes;
        diagnostics.compiled++;
        pending.delete(key);
        while (cache.size > 128 || diagnostics.cacheBytes > 12 * 1024 * 1024) {
          const oldest = cache.keys().next().value;
          diagnostics.cacheBytes -= cache.get(oldest).buffer.length * 4;
          __XenLiveVoiceHost.drums(ctx, bus)?.drop(cache.get(oldest).buffer);
          cache.delete(oldest);
        }
      }
    };
    // Discard only obsolete preparation requests, never an audible event.
    if (__drumBodyQueue.size >= 64) {
      const first = __drumBodyQueue.keys().next().value;
      __drumBodyQueue.get(first).cancel();
      __drumBodyQueue.delete(first);
    }
    job.cancel = () => pending.delete(key);
    __drumBodyQueue.set(ticket, job);
    __drumPumpBodies();
  };
  const trigger = (voice, time, level, kit, inputStyle, eqRef) => {
    if (!["kick", "snare", "hat_closed", "hat_open", "clap", "perc"].includes(voice)) return;
    const style = tO(inputStyle),
      value = Ql(level, 0, 1.5);
    if (value <= 1e-4 || !Number.isFinite(time)) return;
    if (voice === "kick" && typeof __XenBassDuck !== "undefined")
      __XenBassDuck.trigger(ctx, time, value);
    const key = CIe(voice, kit, value, style),
      entry = cache.get(key);
    let output,
      nodes = [],
      hat = { gain: null, cached: !!entry },
      nativeHit = false;
    if (entry) {
      diagnostics.hits++;
      cache.delete(key);
      cache.set(key, entry);
      /* VOICE-HOST-01: prepared bodies play in the resident drum voice worklet; no node is created, connected or disconnected per hit */
      const host =
        typeof ctx.createStereoPanner === "function" ? __XenLiveVoiceHost.drums(ctx, bus) : null;
      if (host) {
        const voiceEqBus = eqRef ? __f52DrumEQBus(ctx, bus, eqRef.lane, eqRef.config, time) : bus,
          out = host.output(eqRef ? "lane:" + eqRef.lane : "bus", voiceEqBus);
        if (out >= 0) {
          const env = entry.recipe.kind === "hat" ? entry.recipe.outputEnvelope : null,
            choke = style.chokeGroup === "hat";
          const chokeOpen = choke && voice === "hat_closed" && openHat;
          if (chokeOpen && openHat.gain) {
            openHat.gain.gain.cancelScheduledValues(time);
            openHat.gain.gain.setTargetAtTime(1e-4, time, 0.01);
          } else if (chokeOpen && openHat.host && openHat.host !== host) openHat.host.choke(time);
          const echoTap = bus.__xenDrumMix?.echoTapFor?.(voice);
          const eo = echoTap ? host.output("echo", echoTap) : -1;
          const hallAmt = eqRef && eqRef.hall > 0.001 ? Math.min(1, eqRef.hall) : 0,
            hallIn = hallAmt ? bus.__xenDrumMix?.hallTap?.() : null;
          const ho = hallIn ? host.output("hall", hallIn) : -1;
          const hit = {
            b: host.id(entry.buffer),
            o: out,
            s: time,
            p: style.pan,
            eo: eo >= 0 ? eo : -1,
            ho: ho >= 0 ? ho : -1,
            hg: ho >= 0 ? hallAmt : 0,
            g: env
              ? [
                  [0, time, env.initialGain],
                  [1, time + env.attackSec, env.peakGain],
                  [3, time + env.attackSec, env.targetGain, env.targetTimeConstantSec]
                ]
              : null,
            ck: !!(chokeOpen && openHat.host === host),
            oh: choke && voice === "hat_open"
          };
          host.play(hit);
          if (choke && voice === "hat_open") openHat = { host };
          return;
        }
      }
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      nodes.push(source, gain);
      source.buffer = entry.buffer;
      source.connect(gain);
      if (entry.recipe.kind === "hat") xk(gain, time, entry.recipe.outputEnvelope);
      else gain.gain.setValueAtTime(1, time);
      const voiceEqBus = eqRef ? __f52DrumEQBus(ctx, bus, eqRef.lane, eqRef.config, time) : bus;
      if (typeof ctx.createStereoPanner === "function") {
        const pan = ctx.createStereoPanner();
        pan.pan.setValueAtTime(style.pan, time);
        gain.connect(pan);
        pan.connect(voiceEqBus);
        nodes.push(pan);
      } else gain.connect(voiceEqBus);
      output = gain;
      source.start(time);
      nativeHit = true;
    } else {
      diagnostics.misses++;
      group = nodes;
      try {
        output = legacy.trigger(voice, time, value, kit, { ...style, chokeGroup: "none" }, eqRef);
      } finally {
        group = null;
      }
      queue(key, voice, value, kit, style);
    }
    /* DRUM-HALL-01 + DRUM-ECHO-LANES-01 on the native path (before the voice host is ready, OfflineAudioContext stem renders):
     the hit's own output also feeds the hall (amount = Last Drum Hit · Hall) and, for a ticked lane, the echo input. */
    if (nativeHit && output && typeof output.connect === "function") {
      // the cold path (legacy synth) sends on its own
      const hallAmt = eqRef && eqRef.hall > 0.001 ? Math.min(1, eqRef.hall) : 0;
      if (hallAmt) {
        const hin = bus.__xenDrumMix?.hallTap?.() || __xenDrumHallFor(ctx, bus);
        if (hin) {
          const hs = ctx.createGain();
          hs.gain.value = hallAmt;
          output.connect(hs);
          hs.connect(hin);
          nodes.push(hs);
        }
      }
      const et = bus.__xenDrumMix?.echoTapFor?.(voice);
      if (et) {
        const es = ctx.createGain();
        output.connect(es);
        es.connect(et);
        nodes.push(es);
      }
    }
    if (style.chokeGroup === "hat") {
      if (voice === "hat_closed" && openHat?.gain) {
        openHat.gain.gain.cancelScheduledValues(time);
        openHat.gain.gain.setTargetAtTime(1e-4, time, 0.01);
      } else if (voice === "hat_closed" && openHat?.host) openHat.host.choke(time);
      if (voice === "hat_open") {
        hat.gain = output;
        openHat = hat;
      }
    }
    retire(nodes, hat);
  };
  /* Loaded outside the scheduler; pending/failed samples drop rather than being replayed late.
    Drum samples share the established main-room drum bus and never allocate worklets. */
  const sampleBuffers = new Map(),
    sampleLoads = new Map(),
    sampleVoices = new Set();
  let wantedSampleIds = new Set();
  const sampleStats = {
    ready: 0,
    loads: 0,
    loadErrors: 0,
    misses: 0,
    dropped: 0,
    played: 0,
    active: 0
  };
  const prepareSamples = (grid) => {
    if (ctx.state === "closed") return Promise.resolve([]);
    const ids = [
      ...new Set(__f52SampleLanes.map((lane) => grid?.sampleSlots?.[lane]?.id).filter(Boolean))
    ];
    wantedSampleIds = new Set(ids);
    for (const [old, buffer] of sampleBuffers)
      if (!wantedSampleIds.has(old)) {
        __XenLiveVoiceHost.drums(ctx, bus)?.drop(buffer);
        sampleBuffers.delete(old);
      }
    sampleStats.ready = sampleBuffers.size;
    return Promise.all(
      ids.map((id) => {
        if (sampleBuffers.has(id)) return Promise.resolve(sampleBuffers.get(id));
        if (sampleLoads.has(id)) return sampleLoads.get(id);
        sampleStats.loads++;
        const load = (async () => {
          const blob = await gw(id);
          if (!blob) throw Error("Missing sample " + id);
          const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
          if (ctx.state !== "closed" && audio?.length && wantedSampleIds.has(id)) {
            sampleBuffers.set(id, audio);
            sampleStats.ready = sampleBuffers.size;
          }
          return audio;
        })()
          .catch((error) => {
            sampleStats.loadErrors++;
            console.warn("[xensonar][live-drum-sample]", id, error);
            return null;
          })
          .finally(() => sampleLoads.delete(id));
        sampleLoads.set(id, load);
        return load;
      })
    );
  };
  const triggerSample = (id, time, level, options = {}) => {
    const audio = sampleBuffers.get(id);
    if (!audio || ctx.state === "closed") {
      sampleStats.misses++;
      return false;
    }
    for (const v of sampleVoices)
      if (v.end !== undefined && v.end < ctx.currentTime) sampleVoices.delete(v);
    if (sampleVoices.size >= 24) {
      sampleStats.dropped++;
      return false;
    }
    if (!Number.isFinite(time) || !Number.isFinite(level) || level <= 0) return false;
    const at = Math.max(ctx.currentTime, time),
      duration = audio.duration;
    const decay = Math.max(0.2, Math.min(2, options.decayLock ?? 1));
    const playSec = decay >= 1 ? duration : duration * decay;
    if (playSec < 0.003) return false;
    const when = Math.min(playSec, 0.008),
      release = Math.min(0.015, playSec * 0.2);
    const tone = Math.max(0, Math.min(1, options.toneLock ?? 1)),
      pan = Math.max(-1, Math.min(1, options.pan ?? 0));
    /* VOICE-HOST-01: the same envelope, low-pass and pan, played by the resident drum voice worklet */
    const host =
      typeof ctx.createStereoPanner === "function" ? __XenLiveVoiceHost.drums(ctx, bus) : null;
    if (host) {
      const sampleEqBus = options.lane
          ? __f52DrumEQBus(ctx, bus, options.lane, options.eq, at)
          : bus,
        out = host.output(options.lane ? "lane:" + options.lane : "bus", sampleEqBus);
      if (out >= 0) {
        const peak = Math.min(1.8, level),
          g = [
            [0, at, 0],
            [1, at + when, peak]
          ];
        if (decay < 1)
          g.push([0, Math.max(at + when, at + playSec - release), peak], [1, at + playSec, 0]);
        const hit = {
          b: host.id(audio),
          o: out,
          s: at,
          p: pan,
          g,
          f: tone < 0.995 ? Math.min(ctx.sampleRate * 0.47, 500 * Math.pow(40, tone)) : 0,
          e: decay < 1 ? at + playSec : 0
        };
        host.play(hit);
        const echoTap = options.lane ? bus.__xenDrumMix?.echoTapFor?.(options.lane) : null;
        if (echoTap) {
          const eo = host.output("echo", echoTap);
          if (eo >= 0) host.play({ ...hit, o: eo });
        }
        sampleVoices.add({ end: at + (decay < 1 ? playSec : duration) });
        sampleStats.played++;
        sampleStats.active = sampleVoices.size;
        return true;
      }
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      nodes = [source, gain];
    source.buffer = audio;
    source.connect(gain);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(Math.min(1.8, level), at + when);
    if (decay < 1) {
      gain.gain.setValueAtTime(Math.min(1.8, level), Math.max(at + when, at + playSec - release));
      gain.gain.linearRampToValueAtTime(0, at + playSec);
    }
    let output = gain;
    if (tone < 0.995) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(
        Math.min(ctx.sampleRate * 0.47, 500 * Math.pow(40, tone)),
        at
      );
      gain.connect(filter);
      output = filter;
      nodes.push(filter);
    }
    const sampleEqBus = options.lane ? __f52DrumEQBus(ctx, bus, options.lane, options.eq, at) : bus;
    if (typeof ctx.createStereoPanner === "function") {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, at);
      output.connect(panner);
      panner.connect(sampleEqBus);
      nodes.push(panner);
    } else output.connect(sampleEqBus);
    sampleVoices.add(source);
    sampleStats.played++;
    sampleStats.active = sampleVoices.size;
    source.addEventListener(
      "ended",
      () => {
        sampleVoices.delete(source);
        sampleStats.active = sampleVoices.size;
        for (const node of nodes)
          try {
            node.disconnect();
          } catch {}
      },
      { once: true }
    );
    source.start(at);
    if (decay < 1) source.stop(at + playSec);
    return true;
  };
  const machine = {
    __visualClock: ctx,
    mixLevel: bus.__xenDrumMix
      ? (value) => {
          bus.__xenDrumMix.setVolume(value);
          return __XenDrumMixReference;
        }
      : null,
    trigger,
    triggerSample,
    prepareSamples,
    invalidateSample: (id) => {
      const host = __XenLiveVoiceHost.drums(ctx, bus);
      for (const [key, buffer] of sampleBuffers) if (!id || key === id) host?.drop(buffer);
      if (id) sampleBuffers.delete(id);
      else sampleBuffers.clear();
      sampleStats.ready = sampleBuffers.size;
    },
    schedulePattern: (pattern, step, time, level, kit, inputStyle, overrides) => {
      const style = tO(inputStyle),
        delay = 0.004 + style.swing * 0.018;
      for (const event of PL(pattern, step))
        trigger(
          event.laneId === "hatClosed"
            ? "hat_closed"
            : event.laneId === "hatOpen"
              ? "hat_open"
              : event.laneId,
          event.timing === "late"
            ? time + delay
            : event.timing === "early"
              ? Math.max(0, time - delay * 0.45)
              : time,
          level * (event.levelMultiplier ?? 1),
          C0({ laneId: event.laneId, globalKit: kit, overrides }),
          style
        );
    },
    getDiagnostics: () => ({
      ...diagnostics,
      cacheEntries: cache.size,
      pendingBodies: pending.size,
      samples: { ...sampleStats }
    })
  };
  destinations.set(bus, machine);
  __f53ActiveLiveDrumMachine = machine;
  const active = __mlSharedDrumMachine.liveEdit?.grid || __mlSharedDrumMachine.snapshot?.exported;
  void machine.prepareSamples(active);
  return machine;
}

/* The drum grid owns its audition entry point, even before Melodic Loop mounts. */
async function __mlPreviewSharedDrums() {
  const bridge = __mlSharedDrumMachine,
    context = bridge.previewContext;
  const grid = im(bridge.liveEdit?.grid || __mlGridFromSelection(bridge.snapshot));
  grid.useCustom = true;
  const bars = Math.max(1, grid.bars || 1),
    seg = Math.max(1, grid.segmentsPerBar || 16);
  const fallback = {
    drumKit: bridge.snapshot?.kit || "dusty_tape",
    drumLaneKitOverrides: {},
    drumLaneSettings: {}
  };
  const spec = __mlCanonicalDrumSpec(
    bridge.snapshot,
    context?.groove || fallback,
    context?.computer || grid
  );
  const composer = {
    ...(context?.composer || { beatsPerBar: 4, stepsPerBar: 16 }),
    bars,
    notes: [],
    tracks: [],
    activeTrackIds: []
  };
  bridge.previewOwned = true;
  bridge.setPreview("preparing", -1);
  let token = null;
  try {
    const started = await hh({
      composer,
      bpm: context?.bpm || bridge.snapshot?.bpm || 108,
      bars,
      trackIds: [],
      ...spec,
      customDrumPattern: grid,
      drumPattern: undefined,
      drumMonitorEnabled: true,
      drumPreviewOnly: true,
      loop: true,
      onToken: (next) => {
        token = next;
        bridge.previewToken = next;
      },
      onPhase: (phase) => {
        if (bridge.previewOwned && bridge.previewToken === token)
          bridge.setPreview(phase, phase === "playing" ? 0 : -1);
      },
      onGlobalPlayheadRatio: (ratio) => {
        if (bridge.previewOwned && bridge.previewToken === token && Number.isFinite(ratio))
          bridge.setPreview(
            "playing",
            __mlPreviewMarkerIndex(ratio, bars, seg, grid.segmentMarkers)
          );
      }
    });
    if (!started || !bridge.previewOwned || bridge.previewToken !== token) {
      if (bridge.previewToken === token) {
        bridge.previewOwned = false;
        bridge.setPreview("idle", -1);
      }
      return false;
    }
    // DR-PREV-MUTE-01: an edit during asynchronous initial stem rendering
    // must be heard even when no playing stem existed at edit time.
    __xenRequestDrumMuteRefresh();
    return true;
  } catch (error) {
    if (bridge.previewToken === token) {
      bridge.previewOwned = false;
      bridge.setPreview("idle", -1);
    }
    throw error;
  }
}
function __mlStopSharedDrums() {
  const bridge = __mlSharedDrumMachine;
  if (!bridge.previewOwned) return false;
  bridge.previewOwned = false;
  const stillOwner = bridge.previewToken !== null && uP(bridge.previewToken);
  if (stillOwner) hS();
  bridge.previewToken = null;
  bridge.setPreview("idle", -1);
  return stillOwner;
}
const aE = (e) => e === "normal" || e === "double" || e === "half",
  rx = (e) => e === "flowing" || e === "grainy",
  N9 = (e, t = 0.22) => {
    const n = typeof e == "number" && Number.isFinite(e) ? e : t;
    return Math.min(1, Math.max(0, n));
  },
  a2e = () => ({ active: !1, id: "", syncToBeat: !0, volume: 0.22, timeMode: "normal" }),
  o2e = () => ({
    active: !1,
    id: "",
    volume: 0.22,
    timeMode: "normal",
    granulationMode: "flowing",
    granularSettings: Ese("flowing"),
    impulsRasterEvery: Xl.every,
    impulsRasterCycleDiv: Xl.cycleDiv,
    impulsRasterClockMode: Xl.clockMode,
    impulsRasterPattern: [...Xl.pattern]
  }),
  i2e = () => {
    const e = a2e(),
      t = o2e();
    return {
      materialLoopActive: e.active,
      materialLoopSyncToBeat: e.syncToBeat,
      materialLoopId: e.id,
      materialLoopVolume: e.volume,
      materialLoopTimeMode: e.timeMode,
      rootFollowImpulsRasterMuted: false,
      rootFollowLoopActive: t.active,
      rootFollowLoopId: t.id,
      rootFollowLoopVolume: t.volume,
      rootFollowLoopTimeMode: t.timeMode,
      rootFollowLoopGranulationMode: t.granulationMode,
      rootFollowGranularSettings: t.granularSettings,
      rootFollowImpulsRasterEvery: t.impulsRasterEvery,
      rootFollowImpulsRasterCycleDiv: t.impulsRasterCycleDiv,
      rootFollowImpulsRasterClockMode: t.impulsRasterClockMode,
      rootFollowImpulsRasterPattern: t.impulsRasterPattern
    };
  },
  s2e = (e) => {
    const t = rx(e.rootFollowLoopGranulationMode) ? e.rootFollowLoopGranulationMode : "flowing";
    return {
      active: !!e.rootFollowLoopActive,
      id: e.rootFollowLoopId ?? "",
      timeMode: aE(e.rootFollowLoopTimeMode) ? e.rootFollowLoopTimeMode : "normal",
      volume: N9(e.rootFollowLoopVolume),
      granulationMode: t,
      granularSettings: Jr(e.rootFollowGranularSettings, t),
      impulsRasterEvery: Lo(e.rootFollowImpulsRasterEvery),
      impulsRasterCycleDiv: Lo(e.rootFollowImpulsRasterCycleDiv),
      impulsRasterClockMode: hT(e.rootFollowImpulsRasterClockMode),
      impulsRasterPattern: Wy(e.rootFollowImpulsRasterPattern, {
        counterDiv: e.rootFollowImpulsRasterEvery,
        everyFallback: e.rootFollowImpulsRasterEvery
      })
    };
  },
  l2e = (e) => ({
    rootFollowLoopActive: e.active,
    rootFollowLoopId: e.id,
    rootFollowLoopTimeMode: e.timeMode,
    rootFollowLoopVolume: e.volume,
    rootFollowLoopGranulationMode: e.granulationMode,
    rootFollowGranularSettings: e.granularSettings,
    rootFollowImpulsRasterEvery: e.impulsRasterEvery,
    rootFollowImpulsRasterCycleDiv: e.impulsRasterCycleDiv,
    rootFollowImpulsRasterClockMode: e.impulsRasterClockMode,
    rootFollowImpulsRasterPattern: e.impulsRasterPattern
  }),
  EL = "xensonar-particle-sample-profile-mode",
  c2e = () => {
    if (typeof window > "u") return "current_db_v2";
    try {
      return window.localStorage.getItem(EL) === "legacy_90_40" ? "legacy_90_40" : "current_db_v2";
    } catch {
      return "current_db_v2";
    }
  },
  u2e = (e) => ({
    ...__XenDroneStart,
    echoOn: !1,
    echoTempo: 400,
    echoDecay: 0.6,
    waveRadius: 1.09,
    waveDecay: "abrupt",
    gridOn: !0,
    gridBase: 440,
    gridTuning: "12edo",
    gridMode: "ionian",
    rememberGrid: !1,
    gridStates: {},
    manualGridMutedSteps: xF("ionian", "12edo"),
    manualGridStepOffsets: Array.from({ length: 12 }, () => 0),
    particleSystem: "ji",
    churchMode: "ionian",
    lockCursorToGrid: !1,
    cursorSpeed: 4,
    droneDriveOn: !1,
    droneDriveAmount: 0.22,
    droneDriveTone: 0.52,
    droneDriveMix: 0.26,
    droneDriveOutput: 0.82,
    droneRhythmCustomSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    drumActive: !0,
    drumPattern: "broken_lilt",
    drumKit: "dusty_tape",
    drumLaneKits: { ...Ky },
    drumVolume: 0.52,
    drumEdge: Kn.edge,
    drumSoftness: Kn.softness,
    drumAir: Kn.air,
    drumSnap: Kn.snap,
    grooveSwing: Kn.swing,
    drumConfigMode: "preset",
    drumConfigId: "",
    bassActive: !0,
    bassPattern: "forge_fractured",
    bassPatternMode: "preset",
    bassClipId: "",
    psyBassPitchMode: "classic-semitone",
    ...__f48RackParams,
    bassVolume: 0.1,
    bassTone: 0.48,
    bassGrit: 0.18,
    bassRootMode: "auto",
    bassRootHz: 55,
    particlePreset: __xenStarterSourceSettings().particle.particlePreset,
    particleSampleProfileMode: c2e(),
    particleGradientX: "edge_spark",
    particleGradientY: "warm_center",
    waveTimbreGradientEnabled: !0,
    waveTimbreGradientX: "wire_to_psy",
    waveVolumeGradientEnabled: !1,
    waveVolumeGradientX: "none",
    waveOvertonesEnabled: !1,
    droneOvertoneWaveform: "triangle",
    waveOvertoneWaveform: "triangle",
    waveOvertoneMode: "arp",
    waveOvertoneArpRate: 64,
    waveOvertoneArpPattern: "updown",
    waveOvertoneArpSteps: 8,
    waveOvertoneGlobalLevel: 1,
    waveOvertones: Ud(),
    thunderModeEnabled: !0,
    thunderQuantizeGestureAttack: !1,
    waveStarterHoldSegments: 24,
    waveStarterHoldCustomSegments: 48,
    waveStarterHoldReferenceBars: 1,
    waveStarterHoldPatternSteps: Array.from({ length: 24 }, () => 1),
    waveStarterHoldSlotVolumes: [],
    waveStarterHoldMicrotiming: [],
    waveStarterHoldSoundPreset: __xenStarterSourceSettings().waveStarter.waveStarterHoldSoundPreset,
    keyboardHoldSegments: __XenKeyboardHoldStartupDemo.segments,
    keyboardHoldCustomSegments: 48,
    keyboardHoldReferenceBars: __XenKeyboardHoldStartupDemo.bars,
    keyboardHoldPatternSteps: __XenKeyboardHoldStartupDemo.steps.slice(),
    keyboardHoldPitchCents: __XenKeyboardHoldStartupDemo.cents.slice(),
    keyboardHoldSlotVolumes: [],
    keyboardHoldMicrotiming: [],
    keyboardHoldSoundPreset: __xenStarterSourceSettings().keyboard.keyboardHoldSoundPreset,
    particleVolume: 0.165,
    particleMute: !1,
    quantizeOn: !1,
    quantizeBpm: 108,
    ...i2e(),
    resonanceHotkeyMode: "keyboard-extension",
    agentEnabled: MF("ji", "ionian"),
    agentVolumes: lw("ji").map(() => 1),
    droneJIOvertones: { ...(e[__XenDroneStart.dronePreset] ?? Ud()) },
    droneJIOvertonesByPreset: pj(e)
  }),
  d2e = (e, t) => {
    const n = { ...e, ...t };
    n.particleVolume = Math.min(hF, Math.max(0, n.particleVolume));
    const r = jH(n.particlePreset);
    return (
      ["crystal_bowl", "shimmer_pad", "velvet_bloom"].includes(r) &&
        (n.particleVolume = Math.min(n.particleVolume, r === "crystal_bowl" ? 0.24 : 0.22)),
      n
    );
  },
  m2e = () => {
    const t = "ionian",
      n = "12edo",
      r = "ionian",
      a = MF("ji", t);
    return {
      ...__XenDroneStart,
      gridOn: !0,
      showGrid: !0,
      lockCursorToGrid: !0,
      cursorSnap: !0,
      gridTuning: n,
      gridMode: r,
      manualGridMutedSteps: xF(r, n),
      manualGridStepOffsets: Array.from({ length: 12 }, () => 0),
      particleSystem: "ji",
      particlePreset: "dust_chime",
      churchMode: t,
      quantizeEvents: !0,
      quantizeOn: !0,
      quantizeBpm: 108,
      drumActive: !0,
      drumOn: !0,
      drumPattern: "broken_lilt",
      drumKit: "dusty_tape",
      drumLaneKits: { ...Ky },
      drumVolume: 0.52,
      drumEdge: Kn.edge,
      drumSoftness: Kn.softness,
      drumAir: Kn.air,
      drumSnap: Kn.snap,
      grooveSwing: Kn.swing,
      bassActive: !0,
      bassOn: !0,
      bassPattern: "stotter",
      bassVolume: 0.1,
      bassTone: 0.48,
      bassGrit: 0.18,
      droneRhythmCustomSteps: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
      materialLoopActive: !1,
      rootFollowLoopActive: !1,
      droneDriveOn: !1,
      droneDriveAmount: 0.22,
      droneDriveTone: 0.52,
      droneDriveMix: 0.26,
      droneDriveOutput: 0.82,
      particleGradientX: "edge_spark",
      particleGradientY: "warm_center",
      particleVolume: 0.165,
      particleMute: !1,
      resonanceHotkeyMode: "keyboard-extension",
      agentEnabled: a,
      agentVolumes: a.map(() => 1)
    };
  };
function p2e(e) {
  const initialized = P.useRef(false);
  P.useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    ((() => {
      const restored = __xenDronePersist.load();
      e.setDronePreset(restored.dronePreset || __XenDroneStart.dronePreset);
      e.updateNParams({
        ...Object.fromEntries(
          Object.entries(m2e()).filter(
            ([key]) =>
              !__f350IsRhythmKey(key) && !/^(particle|agent|keyboard|keyHold|wave)/i.test(key)
          )
        ),
        ...restored,
        droneEnabled:
          typeof restored.droneEnabled === "boolean"
            ? restored.droneEnabled
            : __xenDronePersist.hadPreviousVolume()
      });
      e.setDroneVolume(__xenDronePersist.loadVolume());
    })(),
      __XenMainRoomSessionBridge.defaultsReady());
  }, []);
}
const h2e = IT(Fd(), 0),
  f2e = { ...h2e, formantWet: 0 };
function g2e(e) {
  const {
    enabled: t,
    myceliumSnapshotRef: n,
    myceliumDroneAmountRef: r,
    myceliumDroneModRef: a
  } = e;
  P.useEffect(() => {
    if (!t) {
      a.current = f2e;
      return;
    }
    let o = 0;
    const i = () => {
      ((a.current = IT(n.current, r.current)), (o = requestAnimationFrame(i)));
    };
    return ((o = requestAnimationFrame(i)), () => cancelAnimationFrame(o));
  }, [t]);
}
const b2e = (e, t, n) => Math.min(n, Math.max(t, e));
function y2e(e) {
  const {
    audioCtx: t,
    impactDecayOn: n,
    particleVolume: r,
    nexusParamsRef: a,
    waveLaunchAtRef: o,
    waveImpactDecayRef: i
  } = e;
  P.useEffect(() => {
    if (!n) {
      ((i.current = 1), (a.current.particleVolume = r));
      return;
    }
    let s = 0;
    const l = () => {
      const c = a.current,
        d = r;
      if (n && o.current > 0) {
        const p = Ii(t),
          f = Math.max(0, p - o.current),
          b = b2e(1 - f / 1.25, 0.2, 1);
        ((i.current = b), (c.particleVolume = d * b));
      } else ((i.current = 1), (c.particleVolume = d));
      s = requestAnimationFrame(l);
    };
    return ((s = requestAnimationFrame(l)), () => cancelAnimationFrame(s));
  }, [t, n, r]);
}
const S2e = (e, t, n) => Math.min(n, Math.max(t, e));
function v2e(e) {
  const {
      audioCtx: t,
      nexusActive: n,
      resonanceInputActive: r,
      myzelEnabled: a,
      tParams: o,
      nParamsUI: i,
      myzelBallMode: s,
      myzelNodeMode: l,
      myzelDriveEnabled: c,
      myzelInterpreterMix: d,
      installationSharedFieldActive: p,
      myceliumSnapshotRef: f,
      myceliumDroneAmountRef: b,
      myceliumDroneModRef: g,
      myzelGateRef: y,
      myzelLayerModRef: x,
      installationSharedFieldActiveRef: A,
      keyboardWindowOffsetRef: M,
      setKeyboardWindowStamp: v,
      commitResonanceCursorY: w,
      nexusRefs: R,
      nexusParamsRef: k,
      impactDecayOn: I,
      waveLaunchAtRef: E,
      waveImpactDecayRef: F,
      resetResonanceActionHolds: L,
      releaseHeldScheduledTones: B
    } = e,
    O = P.useRef(w),
    T = P.useRef(B);
  (P.useEffect(() => {
    O.current = w;
  }, [w]),
    P.useEffect(() => {
      T.current = B;
    }, [B]),
    P.useEffect(() => {
      b.current = S2e(0.12 + o.intensityGlobal * 0.68, 0, 1);
    }, [o.intensityGlobal]),
    g2e({ enabled: a, myceliumSnapshotRef: f, myceliumDroneAmountRef: b, myceliumDroneModRef: g }),
    P.useEffect(() => {
      if (a) return;
      ((y.current = 0), (x.current = ET(Fd(), o.intensityGlobal, i.bassRootHz, s, l)));
      const _ = R.current,
        G = t?.currentTime ?? 0;
      _.myzelMasterGain?.gain.setTargetAtTime(1e-4, G, 0.05);
    }, [a, t, o.intensityGlobal, i.bassRootHz, s, l]),
    P.useEffect(() => {
      A.current = p;
    }, [p]),
    P.useEffect(() => {
      ((M.current = 0),
        v((_) => _ + 1),
        !__xenGridMuted(i) && i.lockCursorToGrid && O.current(R.current.cursorY, { syncHud: !1 }));
    }, [
      i.lockCursorToGrid,
      i.gridBase,
      i.gridTuning,
      i.manualGridMutedSteps,
      i.manualGridStepOffsets,
      i.rootFollowImpulsRasterMuted
    ]),
    y2e({
      audioCtx: t,
      impactDecayOn: I,
      particleVolume: i.particleVolume,
      nexusParamsRef: k,
      waveLaunchAtRef: E,
      waveImpactDecayRef: F
    }),
    P.useEffect(() => {
      r || (L(), T.current());
    }, [r, L]),
    P.useEffect(() => {
      const _ = R.current.myzelDriveShaper,
        G = R.current.myzelDriveGain;
      !_ ||
        !G ||
        ((_.curve = c ? Tx(d.driveAmount) : null),
        (_.oversample = c ? (globalThis.__xenOS?.(_, "4x") ?? "4x") : "none"),
        G.gain.setTargetAtTime(
          c ? Math.max(1, 1 + d.driveAmount * 2.5) : 1,
          t?.currentTime ?? 0,
          0.04
        ));
    }, [t, c, d.driveAmount, n]));
}
const g0 = [];
let O9 = 0;
const Hb = (e, t) => {
    const n = t.current;
    (g0.push({
      sequence: ++O9,
      atMs: typeof performance < "u" ? performance.now() : Date.now(),
      event: e,
      filterPresent: !!n.filter,
      gainPresent: !!n.gain,
      overtoneMasterPresent: !!n.overtoneMaster,
      jiVoiceCount: Object.keys(n.jiOscs).length,
      manualJiVoiceCount: Object.keys(n.manualJiOscs).length
    }),
      g0.length > 128 && g0.splice(0, g0.length - 128));
  },
  A2e = () => g0.map((e) => ({ ...e })),
  x2e = () => {
    ((g0.length = 0), (O9 = 0));
  };
if (typeof globalThis < "u") {
  const e = globalThis;
  e.__XENSONAR_JI_OWNERSHIP_PROBE__ ??= { read: A2e, clear: x2e };
}
function M2e(e, t, n) {
  Object.keys(n.current.jiOscs).length === 0 &&
    oc.forEach((r) => {
      const a = e.createOscillator(),
        o = e.createGain();
      ((a.type = "sine"),
        (o.gain.value = 0),
        a.connect(o),
        o.connect(t),
        a.start(),
        (n.current.jiOscs[r.label] = a),
        (n.current.jiGains[r.label] = o));
    });
}
function w2e(e) {
  (Object.values(e.current.jiOscs).forEach((t) => {
    (t.stop(), t.disconnect());
  }),
    Object.values(e.current.jiGains).forEach((t) => t.disconnect()),
    (e.current.jiOscs = {}),
    (e.current.jiGains = {}));
} /* LIVE-GF-02: per-frame drone automation without redundant AudioParam events.
   A repeated setTargetAtTime(target,now,tc) with unchanged target/tc restarts the same exponential
   (memoryless), so it is skipped once the audible value has arrived. Several writers of one param in
   the same animation frame keep their order: the first changed call makes the rest of the frame
   write again, so the last writer stays effective. Any doubt (value moved by another writer, more
   than 4 calls per frame, NaN, no frame clock) falls back to the plain call. */
function __xenParamTarget(param, target, now, tc) {
  if (!param) return;
  let s = param.__xenPT;
  if (!s)
    s = param.__xenPT = {
      frame: -1,
      k: 0,
      pn: 0,
      dirty: false,
      cur: new Float64Array(8),
      prev: new Float64Array(8),
      eT: NaN,
      eC: NaN
    };
  // AudioContext.currentTime may advance between two callbacks of one frame; the frame clock does not.
  const frame =
    typeof document !== "undefined" && document.timeline ? document.timeline.currentTime : now;
  if (frame !== s.frame) {
    const t = s.prev;
    s.prev = s.cur;
    s.cur = t;
    s.pn = s.k;
    s.k = 0;
    s.dirty = false;
    s.frame = frame;
  }
  const k = s.k;
  s.k = k + 1;
  if (k < 4) {
    s.cur[2 * k] = target;
    s.cur[2 * k + 1] = tc;
    const pn = s.pn;
    if (
      !s.dirty &&
      k < pn &&
      pn <= 4 &&
      s.prev[2 * k] === target &&
      s.prev[2 * k + 1] === tc &&
      s.prev[2 * pn - 2] === s.eT &&
      s.prev[2 * pn - 1] === s.eC
    ) {
      // Relative part covers the float32 stall of a restarted exponential (value rests just short of the target).
      const d = param.value - s.eT,
        m = s.eT < 0 ? -s.eT : s.eT,
        tol = 1.5e-3 * m + 1e-5;
      if (d <= tol && d >= -tol) return;
    }
  }
  s.dirty = true;
  param.setTargetAtTime(target, now, tc);
  s.eT = target;
  s.eC = tc;
}
function __xenEchoSyncFeedback(state, params, now) {
  const feedback = state?.delayFeedback?.gain;
  const delay = state?.delayNode?.delayTime;
  if (!feedback) return;
  const target = params?.echoOn ? Me(params.echoDecay ?? 0.6, 0, 0.96) : 0;
  if (delay) {
    const tempo = Me(params.echoTempo ?? 400, 30, 2900) / 1000;
    if (state.__xenEchoTempo !== tempo) {
      delay.setTargetAtTime(tempo, now, 0.1);
      state.__xenEchoTempo = tempo;
    }
  }
  if (state.__xenEchoTarget !== target || state.__xenEchoForceResync) {
    feedback.cancelScheduledValues(now);
    feedback.setTargetAtTime(target, now, target > 0 ? 0.055 : 0.025);
    state.__xenEchoTarget = target;
    state.__xenEchoForceResync = false;
  }
}
function R2e(e) {
  const { ctx: t, getLiveMasterBus: n, nexusRefs: r } = e,
    a = t.createOscillator(),
    o = t.createBiquadFilter(),
    i = t.createGain();
  ((a.type = "sawtooth"),
    (a.frequency.value = 110),
    (o.type = "lowpass"),
    (o.frequency.value = 400),
    (o.Q.value = 2),
    (i.gain.value = 0.02),
    a.connect(o),
    o.connect(i),
    a.start());
  const s = t.createDelay(3),
    l = t.createGain();
  l.gain.value = 0;
  r.current.__xenEchoTarget = undefined;
  r.current.__xenEchoTempo = undefined;
  r.current.__xenEchoForceResync = true;
  return (
    s.connect(l),
    l.connect(s),
    s.connect(n(t, "space")),
    (r.current.osc = a),
    (r.current.filter = o),
    (r.current.gain = i),
    (r.current.delayNode = s),
    (r.current.delayFeedback = l),
    {
      osc: a,
      filter: o,
      gain: i,
      ensureJiLayer: () => M2e(t, o, r),
      dispose: () => {
        (a.stop(),
          a.disconnect(),
          o.disconnect(),
          i.disconnect(),
          r.current.delayNode && r.current.delayNode.disconnect(),
          r.current.delayFeedback && r.current.delayFeedback.disconnect(),
          w2e(r));
      }
    }
  );
}
const __xenBgGradCache = new WeakMap(),
  __xenBgCanvasCache = new WeakMap();
function C2e(e, t, n) {
  const canOff =
    typeof document !== "undefined" &&
    typeof document.createElement === "function" &&
    e.canvas &&
    e.canvas.width > 0 &&
    e.canvas.height > 0;
  if (canOff) {
    const pw = e.canvas.width,
      ph = e.canvas.height,
      gw = 160,
      gh = 88,
      cx = Math.round(t.cursorX / 4) * 4,
      cy = Math.round(t.cursorY / 4) * 4;
    let bc = __xenBgCanvasCache.get(e);
    if (!bc) {
      const cv = document.createElement("canvas");
      cv.width = gw;
      cv.height = gh;
      bc = { cv, ctx: cv.getContext("2d", { alpha: false }) || cv.getContext("2d"), key: "" };
      __xenBgCanvasCache.set(e, bc);
    }
    const key = cx + "|" + cy;
    if (bc.key !== key && bc.ctx) {
      if (bc.cv.width !== gw || bc.cv.height !== gh) {
        bc.cv.width = gw;
        bc.cv.height = gh;
      }
      const bctx = bc.ctx;
      bctx.setTransform(gw / vr, 0, 0, gh / ir, 0, 0);
      const r = bctx.createRadialGradient(cx, cy, 0, vr / 2, ir / 2, vr);
      (r.addColorStop(0, "#1a1525"), r.addColorStop(1, "#050508"));
      bctx.fillStyle = r;
      bctx.fillRect(0, 0, vr, ir);
      bc.key = key;
    }
    e.save();
    e.setTransform(1, 0, 0, 1, 0, 0);
    e.imageSmoothingEnabled = true;
    e.drawImage(bc.cv, 0, 0, pw, ph);
    e.restore();
  } else {
    let gc = __xenBgGradCache.get(e);
    const cx = Math.round(t.cursorX),
      cy = Math.round(t.cursorY);
    if (!gc || gc.cx !== cx || gc.cy !== cy || gc.w !== vr || gc.h !== ir) {
      const r = e.createRadialGradient(t.cursorX, t.cursorY, 0, vr / 2, ir / 2, vr);
      (r.addColorStop(0, "#1a1525"), r.addColorStop(1, "#050508"));
      gc = { cx, cy, w: vr, h: ir, r };
      __xenBgGradCache.set(e, gc);
    }
    ((e.fillStyle = gc.r), e.fillRect(0, 0, vr, ir));
  }
  ((e.strokeStyle = "rgba(120, 90, 160, 0.06)"), (e.lineWidth = 2), e.beginPath());
  for (let a = 0; a < 8; a++) {
    const amp = 150 * Math.sin(n * 0.2 + a * 0.5);
    for (let o = 0; o < vr; o += 50) {
      const i = ir / 2 + Math.sin(o * 0.005 + n + a) * amp;
      o === 0 ? e.moveTo(o, i) : e.lineTo(o, i);
    }
  }
  e.stroke();
}
/* Refucktor Drone Pilot N21-F2: scale is owned by the existing instrument grid,
   pitch by the slider. Existing cursor-follow resonance/particles remain untouched. */
function __xenDroneIsPilot(p) {
  return p === "dark_sub" || p === "ethereal_halo";
}
function __xenDroneTargetHz(params) {
  const raw = Math.max(
    27.5,
    Math.min(110, Number.isFinite(params.droneFixedHz) ? params.droneFixedHz : 55)
  );
  if (!params.droneSnapToGrid) return raw;
  const notes = Fx(
    params.gridBase ?? 440,
    params.gridTuning ?? "12edo",
    params.manualGridMutedSteps ?? [],
    params.manualGridStepOffsets ?? []
  );
  let best = raw,
    distance = Infinity;
  for (const note of notes) {
    if (!Number.isFinite(note) || note < 27.5 || note > 110) continue;
    const d = Math.abs(Math.log2(note / raw));
    if (d < distance) {
      distance = d;
      best = note;
    }
  }
  return best;
}

/* REFUCKTOR P2: this is the May 2026 Refucktor's REAL createDroneVoice graph.
   The old main-room drone graph is isolated by a zero-gain legacy gate.
   The new oscillator->filter->gain feeds ARCHIVED Refucktor echo/master/compressor;
   that independent output joins the shared DRONE VOLUME bus, bypassing Legacy FX.
   AudioNode LFO performs detune autonomously. Cursor visuals never retune it. */
function __xenRefucktorCreateDroneVoice(ctx, destination, frequency, preset) {
  const root = ctx.createOscillator();
  const upper = ctx.createOscillator();
  const gain = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = "lowpass";
  filter.frequency.value = 1800;
  filter.Q.value = 0.7;

  root.frequency.value = frequency;
  upper.frequency.value = frequency * 1.5;
  lfo.frequency.value = 0.11;
  lfoGain.gain.value = 14;
  lfo.connect(lfoGain);
  lfoGain.connect(root.detune);
  lfoGain.connect(upper.detune);

  switch (preset) {
    case "warm_pad":
      root.type = "triangle";
      upper.type = "sine";
      gain.gain.value = 0.08;
      break;
    case "reed_drone":
      root.type = "sawtooth";
      upper.type = "triangle";
      gain.gain.value = 0.055;
      filter.frequency.value = 1400;
      break;
    case "pulse_matrix":
      root.type = "square";
      upper.type = "square";
      gain.gain.value = 0.03;
      lfo.frequency.value = 1.4;
      lfoGain.gain.value = 22;
      break;
    case "dark_sub":
      root.type = "sine";
      upper.type = "triangle";
      gain.gain.value = 0.11;
      filter.frequency.value = 700;
      break;
    case "ethereal_halo":
      root.type = "sine";
      upper.type = "sine";
      gain.gain.value = 0.06;
      filter.frequency.value = 2200;
      break;
  }

  const targetGain = Math.max(gain.gain.value, 0.0001);
  gain.gain.value = 0.0001;

  root.connect(filter);
  upper.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  const startAt = ctx.currentTime + 0.01;
  gain.gain.cancelScheduledValues(startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(targetGain, startAt + 0.28);

  root.start(startAt);
  upper.start(startAt);
  lfo.start(startAt);

  return {
    root,
    upper,
    gain,
    filter,
    lfo,
    lfoGain,
    stop: () => {
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      root.stop(t + 0.7);
      upper.stop(t + 0.7);
      lfo.stop(t + 0.7);
    }
  };
}

function __xenRefucktorCreateEcho(ctx) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const wet = ctx.createGain();
  const dry = ctx.createGain();
  const feedback = ctx.createGain();
  const delayA = ctx.createDelay(1.5);
  const delayB = ctx.createDelay(1.5);
  delayA.delayTime.value = 0.27;
  delayB.delayTime.value = 0.41;
  feedback.gain.value = 0.28;
  wet.gain.value = 0.22;
  dry.gain.value = 1;

  input.connect(dry);
  input.connect(delayA);
  delayA.connect(delayB);
  delayB.connect(feedback);
  feedback.connect(delayA);
  delayB.connect(wet);
  dry.connect(output);
  wet.connect(output);

  return { input, output, wet, dry, feedback };
}

// Source: Refucktor room mix graph, May 2026. Power gate is already owned
// by XenSonar's main-room mixer and must not be duplicated in the Drone.

/* P3: independent Refucktor Drone Workbench, native AudioNode modulation. */
function __xenRefucktorWobbleCurve(shape) {
  const out = new Float32Array(1024);
  for (let i = 0; i < out.length; i++) {
    const x = (2 * i) / (out.length - 1) - 1;
    let y = (x + 1) * 0.5;
    if (shape === "Square") y = 0.5 + 0.5 * Math.tanh(7 * x);
    else if (shape === "Growl") y = 0.5 + 0.5 * Math.tanh(2.5 * x + 0.5 * Math.sin(7 * x));
    else if (shape === "Triangle") y = Math.abs(x);
    // Saw Down uses a native sawtooth oscillator, with a linear unipolar transfer.
    out[i] = Math.min(1, Math.max(0, y));
  }
  return out;
}
const __xenRefucktorStepCurveCache = new Map();
function __xenRefucktorStepCurve(type) {
  const cached = __xenRefucktorStepCurveCache.get(type);
  if (cached) return cached;
  const curve = new Float32Array(64);
  for (let i = 0; i < 64; i++) {
    const p = i / 63;
    let v = 1;
    if (type === 1) v = 0.5 + 0.5 * Math.cos(2 * Math.PI * p); // smooth falling and rising sweep
    if (type === 2) v = p < 0.25 || p > 0.75 ? 1 : 0.04; // chop / center cut
    if (type === 3) v = p; // rising ramp
    if (type === 4) v = 0.5 + 0.5 * Math.cos(4 * Math.PI * p); // double growl
    curve[i] = Math.max(0, Math.min(1, v));
  }
  __xenRefucktorStepCurveCache.set(type, curve);
  return curve;
}
/* AF01: A step envelope is repeatedly interrupted by rhythm changes and Stop.
 * AudioParam.setValueCurveAtTime cannot reliably be cancelled mid-curve in
 * Firefox. Approximate the same cached step shapes with cancellable ramps:
 * linear=2 points, chop=6, cosine=17/33. No new audio nodes or timers. */
function __xenRefucktorScheduleStepShape(param, type, at, duration) {
  const curve = __xenRefucktorStepCurve(type),
    last = curve.length - 1;
  param.setValueAtTime(curve[0], at);
  if (type === 2) {
    // Preserve sharp chop boundaries in the original 64-point source curve.
    for (const i of [15, 16, 47, 48, last])
      param.linearRampToValueAtTime(curve[i], at + (duration * i) / last);
    return;
  }
  const stride = type === 4 ? 2 : type === 3 ? last : 4;
  for (let i = stride; i < last; i += stride)
    param.linearRampToValueAtTime(curve[i], at + (duration * i) / last);
  param.linearRampToValueAtTime(curve[last], at + duration);
}
function __xenRefucktorBuildWorkbenchFX(ctx, destination) {
  const input = ctx.createGain(),
    dry = ctx.createGain(),
    pre = ctx.createGain();
  const crusher = ctx.createWaveShaper(),
    wet = ctx.createGain(),
    tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 6500;
  tone.Q.value = 0.6;
  const output = ctx.createGain(),
    mute = ctx.createGain();
  dry.gain.value = 1;
  wet.gain.value = 0;
  mute.gain.value = 1;
  crusher.curve = globalThis.__XenCurves.tanh(3, 1024, true);
  crusher.oversample = "2x";
  pre.gain.value = 1;
  input.connect(dry);
  dry.connect(output);
  input.connect(pre);
  pre.connect(crusher);
  crusher.connect(tone);
  tone.connect(wet);
  wet.connect(output);
  const flangerDry = ctx.createGain(),
    flangerDelay = ctx.createDelay(0.1),
    flangerWet = ctx.createGain();
  const flangerFeedback = ctx.createGain(),
    flangerLfo = ctx.createOscillator(),
    flangerMod = ctx.createGain();
  flangerDry.gain.value = 1;
  flangerWet.gain.value = 0;
  flangerFeedback.gain.value = 0.22;
  flangerDelay.delayTime.value = 0.009;
  flangerLfo.frequency.value = 0.23;
  flangerMod.gain.value = 0.003;
  output.connect(flangerDry);
  flangerDry.connect(mute);
  output.connect(flangerDelay);
  flangerDelay.connect(flangerWet);
  flangerWet.connect(mute);
  flangerDelay.connect(flangerFeedback);
  flangerFeedback.connect(flangerDelay);
  flangerLfo.connect(flangerMod);
  flangerMod.connect(flangerDelay.delayTime);
  flangerLfo.start();
  mute.connect(destination);
  const wobbleOsc = ctx.createOscillator(),
    wobbleShaper = ctx.createWaveShaper(),
    stepShape = ctx.createGain(),
    wobbleDepth = ctx.createGain();
  wobbleOsc.type = "sine";
  wobbleOsc.frequency.value = 2;
  wobbleShaper.curve = __xenRefucktorWobbleCurve("Sine");
  wobbleDepth.gain.value = 0;
  stepShape.gain.value = 1;
  wobbleOsc.connect(wobbleShaper);
  wobbleShaper.connect(stepShape);
  stepShape.connect(wobbleDepth);
  wobbleOsc.start();
  return {
    ctx,
    input,
    dry,
    pre,
    crusher,
    tone,
    wet,
    output,
    mute,
    wobbleOsc,
    wobbleShaper,
    stepShape,
    wobbleDepth,
    flangerDry,
    flangerDelay,
    flangerWet,
    flangerFeedback,
    flangerLfo,
    flangerMod,
    flangerAmount: null,
    patternTimer: null,
    patternUntil: 0,
    patternStep: 0,
    patternLastValue: 1,
    patternKey: null,
    shape: null,
    rate: null,
    depth: null,
    drive: null
  };
}
function __xenRefucktorStopPattern(fx) {
  if (fx?.patternTimer != null) {
    clearInterval(fx.patternTimer);
    fx.patternTimer = null;
  }
  if (!fx) return;
  const t = fx.ctx.currentTime;
  fx.mute.gain.cancelScheduledValues(t);
  fx.stepShape.gain.cancelScheduledValues(t);
  fx.stepShape.gain.setTargetAtTime(1, t, 0.009);
  fx.mute.gain.setTargetAtTime(1, t, 0.009);
  fx.patternKey = null;
  fx.patternUntil = 0;
  fx.patternStep = 0;
  fx.patternLastValue = 1;
}
function __xenRefucktorScheduleMute(fx, params) {
  /* LIVE-TEMPO-01: the pattern identity keeps the follower tempo (no restart when a glide lands); the steps take the gliding tempo */
  const ctx = fx.ctx,
    bpm = Math.min(260, Math.max(40, Number(__XenLiveTempo.followKey(params.quantizeBpm)) || 120));
  const mode = params.droneRhythm || "Off";
  if (
    fx.patternMode === mode &&
    fx.patternBpm === bpm &&
    fx.patternStepsRef === params.droneRhythmCustomSteps &&
    fx.patternShapesRef === params.droneStepWobbleShapes &&
    (fx.patternTimer != null || (mode === "Off" && !fx.patternHasShapes))
  )
    return;
  fx.patternMode = mode;
  fx.patternBpm = bpm;
  fx.patternStepsRef = params.droneRhythmCustomSteps;
  fx.patternShapesRef = params.droneStepWobbleShapes;
  const stepTypes = Array.isArray(params.droneStepWobbleShapes) ? params.droneStepWobbleShapes : [];
  const hasStepShapes = stepTypes.some((v) => v > 0);
  fx.patternHasShapes = hasStepShapes;
  if (mode === "Off" && !hasStepShapes) {
    if (fx.patternTimer != null || fx.patternKey !== null) __xenRefucktorStopPattern(fx);
    return;
  }
  const steps =
    mode === "Custom" ? Sy(params.droneRhythmCustomSteps) : $6(mode, params.droneRhythmCustomSteps);
  const key = mode + "|" + bpm + "|" + steps.join("") + "|" + stepTypes.join(",");
  if (fx.patternKey !== key) {
    if (fx.patternTimer != null) {
      clearInterval(fx.patternTimer);
      fx.patternTimer = null;
    }
    const now = ctx.currentTime;
    fx.mute.gain.cancelScheduledValues(now);
    fx.mute.gain.setTargetAtTime(1, now, 0.007);
    fx.stepShape.gain.cancelScheduledValues(now);
    fx.stepShape.gain.setTargetAtTime(1, now, 0.007);
    fx.patternKey = key;
    fx.patternStep = 0;
    fx.patternLastValue = 1;
    fx.patternUntil = now + 0.04;
  }
  if (fx.patternTimer == null) {
    fx.patternTimer = setInterval(() => {
      if (fx.ctx.state === "closed") {
        __xenRefucktorStopPattern(fx);
        return;
      }
      __xenRefucktorFillPattern(fx, params);
    }, 25);
  }
  __xenRefucktorFillPattern(fx, params);
}
function __xenRefucktorFillPattern(fx, params) {
  const ctx = fx.ctx,
    bpm = Math.min(260, Math.max(40, Number(__XenLiveTempo.bpmNow(params.quantizeBpm)) || 120));
  const mode = params.droneRhythm || "Off";
  const stepTypes = Array.isArray(params.droneStepWobbleShapes) ? params.droneStepWobbleShapes : [];
  if (mode === "Off" && !stepTypes.some((v) => v > 0)) return;
  const steps =
    mode === "Custom" ? Sy(params.droneRhythmCustomSteps) : $6(mode, params.droneRhythmCustomSteps);
  const duration = 60 / bpm / 4;
  const now = ctx.currentTime;
  // Never catch up stale patterns after a main-thread stall; skip historical steps.
  if (fx.patternUntil < now + 0.012) {
    fx.mute.gain.cancelScheduledValues(now);
    fx.mute.gain.setValueAtTime(fx.patternLastValue, now);
    fx.stepShape.gain.cancelScheduledValues(now);
    fx.stepShape.gain.setValueAtTime(1, now);
    fx.patternUntil = now + 0.035;
    // Resynchronize the index to the next scheduled step, avoiding a burst of old events.
  }
  let count = 0;
  while (fx.patternUntil < now + 0.23 && count++ < 8) {
    const i = fx.patternStep % 16;
    const on = steps[i] !== 0;
    // For pulse patterns a single ON step remains open until the next OFF step.
    const value = on ? 1 : 0.0001,
      at = fx.patternUntil;
    fx.mute.gain.setValueAtTime(fx.patternLastValue, at);
    fx.mute.gain.linearRampToValueAtTime(value, at + Math.min(0.008, duration * 0.12));
    const stepType = Math.max(0, Math.min(4, Number(stepTypes[i]) || 0));
    if (stepType) {
      __xenRefucktorScheduleStepShape(fx.stepShape.gain, stepType, at, duration * 0.98);
    } else fx.stepShape.gain.setValueAtTime(1, at);
    fx.patternLastValue = value;
    fx.patternUntil += duration;
    fx.patternStep++;
  }
}
const __xenRefucktorRateMultipliers = Object.freeze({
  "1/4": 1,
  "1/8": 2,
  "1/8T": 3,
  "1/16": 4,
  "1/32": 8
});
function __xenRefucktorSyncWorkbench(fx, voice, params) {
  const ctx = fx.ctx,
    t = ctx.currentTime;
  // A completely neutral Workbench leaves the archived Refucktor PCM unchanged.
  const shape = params.droneWobbleShape || "Sine";
  if (fx.shape !== shape) {
    fx.wobbleOsc.type =
      shape === "Saw Down"
        ? "sawtooth"
        : shape === "Triangle"
          ? "triangle"
          : shape === "Square"
            ? "square"
            : "sine";
    fx.wobbleShaper.curve = __xenRefucktorWobbleCurve(shape);
    fx.shape = shape;
  }
  const rate = params.droneWobbleRate || "1/8";
  const rateMultiplier = __xenRefucktorRateMultipliers[rate] || 2;
  const bpm = Math.min(260, Math.max(40, Number(__XenLiveTempo.bpmNow(params.quantizeBpm)) || 120));
  const hz = (bpm / 60) * rateMultiplier;
  if (fx.rate !== hz) {
    fx.wobbleOsc.frequency.setTargetAtTime(hz, t, 0.04);
    fx.rate = hz;
  }
  const wobble = Math.max(0, Math.min(1, params.droneWobbleDepth ?? 0));
  const baseCut =
    (voice &&
      (params.dronePreset === "dark_sub" ? 700 : 2200) *
        Math.pow(2, ((params.droneTimbre ?? 0.5) - 0.5) * 2)) ||
    700;
  const depth = wobble * baseCut * 3.5;
  if (fx.depth !== depth) {
    fx.wobbleDepth.gain.setTargetAtTime(depth, t, 0.035);
    fx.depth = depth;
  }
  if (fx.wobbleTarget !== voice?.filter) {
    try {
      fx.wobbleDepth.disconnect();
    } catch {}
    if (voice?.filter) fx.wobbleDepth.connect(voice.filter.frequency);
    fx.wobbleTarget = voice?.filter || null;
  }
  const drive = Math.max(0, Math.min(1, params.droneDubDrive ?? 0));
  if (fx.drive !== drive) {
    fx.pre.gain.setTargetAtTime(1 + 22 * drive, t, 0.035);
    fx.dry.gain.setTargetAtTime(1 - 0.72 * drive, t, 0.035);
    fx.wet.gain.setTargetAtTime(0.62 * drive, t, 0.035);
    fx.tone.frequency.setTargetAtTime(6500 - 3900 * drive, t, 0.06);
    fx.drive = drive;
  }
  const flanger = Math.max(0, Math.min(1, params.droneFlanger ?? 0));
  if (fx.flangerAmount !== flanger) {
    fx.flangerWet.gain.setTargetAtTime(0.53 * flanger, t, 0.04);
    fx.flangerDry.gain.setTargetAtTime(1 - 0.19 * flanger, t, 0.04);
    fx.flangerAmount = flanger;
  }
  __xenRefucktorScheduleMute(fx, params);
}

function __xenRefucktorBuildSubmix(ctx, destination) {
  const echo = __xenRefucktorCreateEcho(ctx);
  const master = ctx.createGain();
  master.gain.value = 0.72;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -22;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.18;
  const output = ctx.createGain();
  output.gain.value = 0.92;
  const fx = __xenRefucktorBuildWorkbenchFX(ctx, echo.input);
  echo.output.connect(master);
  master.connect(compressor);
  compressor.connect(output);
  output.connect(destination);
  // Original DEFAULT_PARAMS are applied once after the createEcho defaults.
  echo.feedback.gain.value = 0.32;
  echo.wet.gain.value = 0.24;
  return { ctx, echo, master, compressor, output, fx };
}
function __xenRefucktorDispose(state) {
  __xenRefucktorStop(state);
  const mix = state?.__xenRefucktorSubmix;
  if (mix) {
    __xenRefucktorStopPattern(mix.fx);
    try {
      mix.fx.wobbleOsc.stop();
    } catch {}
    try {
      mix.fx.flangerLfo.stop();
    } catch {}
    try {
      mix.fx.wobbleDepth.disconnect();
    } catch {}
    for (const node of [
      mix.fx.input,
      mix.fx.dry,
      mix.fx.pre,
      mix.fx.crusher,
      mix.fx.tone,
      mix.fx.wet,
      mix.fx.output,
      mix.fx.mute,
      mix.fx.wobbleOsc,
      mix.fx.wobbleShaper,
      mix.fx.stepShape,
      mix.fx.wobbleDepth,
      mix.fx.flangerDry,
      mix.fx.flangerDelay,
      mix.fx.flangerWet,
      mix.fx.flangerFeedback,
      mix.fx.flangerLfo,
      mix.fx.flangerMod
    ]) {
      try {
        node.disconnect();
      } catch {}
    }
    for (const node of [
      mix.echo.input,
      mix.echo.output,
      mix.echo.wet,
      mix.echo.dry,
      mix.echo.feedback,
      mix.master,
      mix.compressor,
      mix.output
    ]) {
      try {
        node.disconnect();
      } catch {}
    }
    state.__xenRefucktorSubmix = null;
  }
}
function __xenRefucktorStop(state) {
  const voice = state?.__xenRefucktorVoice;
  if (!voice) return;
  state.__xenRefucktorVoice = null;
  state.__xenRefucktorPreset = null;
  state.__xenRefucktorHz = undefined;
  try {
    voice.stop();
  } catch {}
  // When oscillator ends, unlink its isolated graph, not the common mixer.
  voice.root.onended = () => {
    for (const node of [
      voice.root,
      voice.upper,
      voice.filter,
      voice.gain,
      voice.lfo,
      voice.lfoGain
    ]) {
      try {
        node.disconnect();
      } catch {}
    }
  };
}
function __xenRefucktorSync(e) {
  const { ctx, state: n, params: r } = e;
  // Nothing in this standalone sound controls other cursor-driven instruments.
  const cursorFreq = 55 + (1 - n.cursorY / ir) * 385;
  const on = __xenDroneIsPilot(r.dronePreset);
  if (n.__xenLegacyDroneGate && n.__xenLegacyDroneGateValue !== on) {
    // LIVE-GF-03: reopen the parked legacy voice graph before its gate fades in.
    if (!on && n.__xenLegacyDroneGateParkedBus) {
      try {
        n.__xenLegacyDroneGate.connect(n.__xenLegacyDroneGateParkedBus);
      } catch {}
      n.__xenLegacyDroneGateParkedBus = null;
    }
    n.__xenLegacyDroneGate.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.013);
    n.__xenLegacyDroneGateValue = on;
    n.__xenLegacyDroneGateParkAt = on ? ctx.currentTime + 0.25 : 0;
  } else if (
    on &&
    n.__xenLegacyDroneGateParkAt &&
    ctx.currentTime >= n.__xenLegacyDroneGateParkAt &&
    n.__xenLegacyDroneGate
  ) {
    // LIVE-GF-03: a Refucktor preset keeps the whole legacy drone voice (about 25 oscillators) behind
    // a closed gate. Once the gate is silent, unhook it so the audio thread stops rendering that graph.
    n.__xenLegacyDroneGateParkAt = 0;
    if (
      n.droneGroupBus &&
      !n.__xenLegacyDroneGateParkedBus &&
      n.__xenLegacyDroneGate.gain.value < 1e-4
    ) {
      try {
        n.__xenLegacyDroneGate.disconnect(n.droneGroupBus);
        n.__xenLegacyDroneGateParkedBus = n.droneGroupBus;
      } catch {}
    }
  }
  if (!on) {
    if (n.__xenRefucktorSubmix) __xenRefucktorDispose(n);
    return cursorFreq;
  }
  // The regular routing boundary installs the shared volume bus once per ctx.
  if (!n.droneVolumeBus) return cursorFreq;
  const preset = r.dronePreset;
  if (!n.__xenRefucktorSubmix || n.__xenRefucktorSubmix.ctx !== ctx) {
    if (n.__xenRefucktorSubmix) __xenRefucktorDispose(n);
    n.__xenRefucktorSubmix = __xenRefucktorBuildSubmix(ctx, n.droneVolumeBus);
    n.__xenRefucktorEcho = 0.24;
    n.__xenRefucktorFeedback = 0.32;
  }
  // The anchor stays free or snapped. Cursor movement only affects pitch when explicitly enabled.
  const baseRaw = Math.max(
    27.5,
    Math.min(110, Number.isFinite(r.droneFixedHz) ? r.droneFixedHz : 55)
  );
  const derivedGridRev = __XenBassGrid.revision();
  const now = ctx.currentTime,
    follow = !!r.droneCursorFollow;
  const heldY = __xenKeyboardFoundationDetach.cursorY();
  const cursorPos = Math.max(0, Math.min(1, 1 - (heldY ?? n.cursorY) / ir));
  const depth = Math.max(0, Math.min(1, r.droneCursorAmount ?? 0.5));
  const movePitch = follow
    ? Math.max(27.5, Math.min(110, baseRaw * Math.pow(2, (cursorPos - 0.5) * 4 * depth)))
    : baseRaw;
  const gridChanged =
    n.__xenRefucktorGridBase !== r.gridBase ||
    n.__xenRefucktorGridTuning !== r.gridTuning ||
    n.__xenRefucktorMutedSteps !== r.manualGridMutedSteps ||
    n.__xenRefucktorOffsets !== r.manualGridStepOffsets;
  if (gridChanged) {
    n.__xenRefucktorSnapNotes = Fx(
      r.gridBase ?? 440,
      r.gridTuning ?? "12edo",
      r.manualGridMutedSteps ?? [],
      r.manualGridStepOffsets ?? []
    ).filter((h) => Number.isFinite(h) && h >= 27.5 && h <= 110);
    n.__xenRefucktorGridBase = r.gridBase;
    n.__xenRefucktorGridTuning = r.gridTuning;
    n.__xenRefucktorMutedSteps = r.manualGridMutedSteps;
    n.__xenRefucktorOffsets = r.manualGridStepOffsets;
  }
  if (
    !follow ||
    now - (n.__xenRefucktorPitchAt ?? -1) > 0.035 ||
    n.__xenRefucktorGridRaw !== r.droneFixedHz ||
    n.__xenRefucktorGridSnap !== r.droneSnapToGrid ||
    n.__xenRefucktorGridFollow !== follow ||
    n.__xenRefucktorCursorAmount !== depth ||
    n.__xenRefucktorDerivedGridRev !== derivedGridRev ||
    gridChanged
  ) {
    let target = movePitch;
    if (__XenBassGrid.droneUsesGrid(r)) {
      target = __XenBassGrid.quantizeDrone(movePitch);
    } else if (r.droneSnapToGrid) {
      let best = Infinity;
      for (const h of n.__xenRefucktorSnapNotes || []) {
        const dist = Math.abs(Math.log2(h / movePitch));
        if (dist < best) {
          best = dist;
          target = h;
        }
      }
    }
    n.__xenRefucktorTargetHz = target;
    n.__xenRefucktorPitchAt = now;
    n.__xenRefucktorGridRaw = r.droneFixedHz;
    n.__xenRefucktorGridSnap = r.droneSnapToGrid;
    n.__xenRefucktorGridFollow = follow;
    n.__xenRefucktorCursorAmount = depth;
    n.__xenRefucktorDerivedGridRev = derivedGridRev;
  }
  const hz = n.__xenRefucktorTargetHz;
  if (n.__xenRefucktorPreset !== preset || n.__xenRefucktorContext !== ctx) {
    __xenRefucktorStop(n);
    n.__xenRefucktorVoice = __xenRefucktorCreateDroneVoice(
      ctx,
      n.__xenRefucktorSubmix.fx.input,
      hz,
      preset
    );
    n.__xenRefucktorPreset = preset;
    n.__xenRefucktorContext = ctx;
    n.__xenRefucktorHz = hz;
    n.__xenRefucktorTimbre = 0.5;
    n.__xenRefucktorWobble = 0.5;
  }
  const voice = n.__xenRefucktorVoice;
  if (!voice) return cursorFreq;
  const echoAmt = Math.max(0, Math.min(0.85, r.droneRefucktorEcho ?? 0.24));
  const feedbackAmt = Math.max(0, Math.min(0.85, r.droneRefucktorFeedback ?? 0.32));
  if (echoAmt !== n.__xenRefucktorEcho) {
    n.__xenRefucktorSubmix.echo.wet.gain.setTargetAtTime(echoAmt, ctx.currentTime, 0.045);
    n.__xenRefucktorEcho = echoAmt;
  }
  if (feedbackAmt !== n.__xenRefucktorFeedback) {
    n.__xenRefucktorSubmix.echo.feedback.gain.setTargetAtTime(feedbackAmt, ctx.currentTime, 0.045);
    n.__xenRefucktorFeedback = feedbackAmt;
  }
  if (hz !== n.__xenRefucktorHz) {
    voice.root.frequency.setTargetAtTime(hz, ctx.currentTime, 0.07);
    voice.upper.frequency.setTargetAtTime(hz * 1.5, ctx.currentTime, 0.07);
    n.__xenRefucktorHz = hz;
  }
  // Neutral controls exactly reproduce the archived sound, including filter.
  const timbre = Math.max(0, Math.min(1, r.droneTimbre ?? 0.5));
  if (timbre !== n.__xenRefucktorTimbre) {
    const archiveCutoff = preset === "dark_sub" ? 700 : 2200;
    voice.filter.frequency.setTargetAtTime(
      archiveCutoff * Math.pow(2, (timbre - 0.5) * 2),
      ctx.currentTime,
      0.15
    );
    n.__xenRefucktorTimbre = timbre;
  }
  const wobble = Math.max(0, Math.min(1, r.droneVibrato ?? 0.5));
  if (wobble !== n.__xenRefucktorWobble) {
    voice.lfoGain.gain.setTargetAtTime(28 * wobble, ctx.currentTime, 0.12);
    n.__xenRefucktorWobble = wobble;
  }
  __xenRefucktorSyncWorkbench(n.__xenRefucktorSubmix.fx, voice, r);
  return cursorFreq;
}
function k2e(e) {
  if (__xenDroneIsPilot(e.params.dronePreset)) return __xenRefucktorSync(e);
  __xenRefucktorSync(e);
  const {
      ctx: t,
      state: n,
      params: r,
      t: a,
      osc: o,
      filter: i,
      gain: s,
      myceliumDroneModRef: l,
      myzelEnabled: c,
      myzelLayerModRef: d,
      myzelGateRef: p,
      room3BodyEnabled: f,
      room3TimbreStateRef: b,
      droneVolume: g
    } = e,
    y = Ix[r.dronePreset] ?? Ix.warm_pad,
    x = Me(r.droneTimbre, 0, 1),
    A = Math.pow(x, 1.15),
    M = Math.log2(y.overtoneRatio) * 1200,
    v = l.current,
    w = c ? d.current : null,
    R = c ? p.current : 0,
    k = f && c ? b.current : null,
    I = 55 + (1 - n.cursorY / ir) * 385,
    E = w ? Me(0.88 + (w.lowpassHz / 3200) * 0.28 + R * 0.12 + w.shimmer * 1.5, 0.78, 1.45) : 1,
    F = w ? 1 + R * 0.06 + w.shimmer * 0.55 : 1,
    L = w ? DF(I, w.baseHz, Me(0.08 + R * 0.12 + w.shimmer * 0.22, 0, 0.32), kx, Up) : I,
    B = k ? Me(0.92 + k.air * 0.16 + k.resonanceFocus * 0.14 - k.damping * 0.08, 0.82, 1.34) : 1,
    O =
      (y.cutoffBase + (n.cursorX / vr) * y.cutoffSpan) *
      (1 + v.filterBias) *
      E *
      B *
      Math.pow(2, (x - 0.5) * (y.timbreCutoffOctaves ?? 0));
  ((n.wobble *= 0.975), (n.wobblePhase += 0.15 + n.wobble * 0.25));
  const T = Math.sin(n.wobblePhase) * n.wobble,
    _ = Me((r.droneVibrato || 0) + v.vibratoBias, 0, 1),
    G = Math.pow(
      2,
      (Math.sin(a * (y.vibratoRateHz ?? 5) * Math.PI * 2) * (y.vibratoCents ?? 50) * _) / 1200
    ),
    j = (L + T * 4) * G,
    N = t.currentTime,
    W = g <= 5e-4;
  return (
    n.myceliumFormantFilter &&
      n.myceliumFormantGain &&
      (__xenParamTarget(n.myceliumFormantFilter.frequency, v.formantCenterHz, N, 0.18),
      __xenParamTarget(n.myceliumFormantFilter.Q, v.formantQ, N, 0.18),
      __xenParamTarget(n.myceliumFormantGain.gain, W ? 0 : v.formantWet, N, W ? 0.025 : 0.18)),
    y.colourMorph ? __xenDroneColour(t, o, x, n) : o.type !== y.oscA && (o.type = y.oscA),
    i.type !== y.filterType && (i.type = y.filterType),
    __xenParamTarget(o.frequency, j, N, 0.15),
    __xenParamTarget(i.frequency, O + T * 800, N, 0.15),
    __xenParamTarget(i.Q, y.qBase + x * y.qSpan + (k?.resonanceFocus ?? 0) * 0.9, N, 0.15),
    __xenParamTarget(
      s.gain,
      W ? 1e-4 : (y.gainA + x * y.gainASpan + T * 0.015) * F * (1 + (k?.bodyMix ?? 0) * 0.06),
      N,
      W ? 0.025 : 0.15
    ),
    n.oscB &&
      n.gainB &&
      (n.oscB.type !== y.oscB && (n.oscB.type = y.oscB),
      __xenParamTarget(n.oscB.frequency, j, N, 0.15),
      __xenParamTarget(
        n.oscB.detune,
        M + A * y.overtoneDriftCents + (k?.inharmonicity ?? 0) * 22,
        N,
        0.15
      ),
      __xenParamTarget(
        n.gainB.gain,
        W
          ? 1e-4
          : (y.gainBBase + A * y.gainBProfile) *
              (1 + R * 0.08 + (k?.partialGroups.formant ?? 0) * 0.04),
        N,
        W ? 0.025 : 0.15
      )),
    n.lfo &&
      n.lfoGain &&
      (__xenParamTarget(n.lfo.frequency, y.lfoBase + x * y.lfoSpan, N, 0.15),
      __xenParamTarget(n.lfoGain.gain, 2 + x * 10, N, 0.15)),
    oc.forEach((V) => {
      const U = n.jiOscs[V.label],
        H = n.jiGains[V.label];
      if (U && H) {
        __xenParamTarget(U.frequency, j * V.ratio, N, 0.15);
        const K = r.droneJIOvertones[V.label] || 0;
        __xenParamTarget(H.gain, W ? 0 : K * 0.015, N, W ? 0.025 : 0.15);
      }
      const q = n.manualJiOscs[V.label];
      q && __xenParamTarget(q.frequency, j * V.ratio, N, 0.15);
    }),
    I
  );
}
function P2e(e) {
  const { active: t, config: n, cursor: r, oscillatorBall: a } = e;
  if (!t) return [{ x: r.x, y: r.y, weight: 1 }];
  const o = [];
  return (
    n.nomadAttractors.cursor && o.push({ x: r.x, y: r.y, weight: 1 }),
    n.nomadAttractors.oscillatorBall && a && o.push({ x: a.x, y: a.y, weight: 1.2 }),
    o
  );
}
function nO(e) {
  return Tj(e.eventSoundSelectionId ?? e.fallbackResidentSound, {
    elasticPitch: !!e.elasticPitchEnabled
  });
}
function I2e(e) {
  const t = LRe({
      active: e.active,
      config: e.config,
      nodes: e.nodes,
      oscillatorBall: e.oscillatorBall,
      sourceWidth: e.sourceWidth,
      sourceHeight: e.sourceHeight,
      targetWidth: e.targetWidth,
      targetHeight: e.targetHeight
    }),
    n = BRe({
      frame: t,
      active: e.active,
      config: e.config,
      ripples: e.ripples,
      sectorPulses: e.sectorPulses,
      nowMs: e.nowMs,
      targetFreq: e.targetFreq
    });
  if (n.length === 0)
    return {
      residentEventCount: 0,
      queuedEventCount: 0,
      directEventCount: 0,
      quantized: e.quantizeOn
    };
  if (e.quantizeOn) {
    const r = e.audioCtx;
    if (!r)
      return {
        residentEventCount: n.length,
        queuedEventCount: 0,
        directEventCount: 0,
        quantized: !0
      };
    const a = Ii(r),
      o = yS(e.gridTempoBpm, e.quantizeGrid, e.quantizeReferenceBars ?? 1),
      i = OH(e.quantizeAnchorRef.current, a);
    return (
      (e.quantizeAnchorRef.current = i),
      n.forEach((s) => {
        const l = nO({
            eventSoundSelectionId: s.soundSelectionId,
            elasticPitchEnabled: s.elasticPitchEnabled,
            fallbackResidentSound: e.config.residentSound
          }),
          c = `resident:${s.targetId}:${s.sourceKind}`,
          d = _H({ nowSec: a, stepSec: o, anchorSec: i, sourceKey: c, targetKind: "resident" });
        zH(e.waveCollisionQueueRef.current, {
          dueTime: d.dueTime,
          macroDueTime: d.macroDueTime,
          sourceKey: c,
          freq: s.freq * l.collision.freqMul,
          amp: jP(e.config, s.amp, l.collision.ampMul),
          preset: l.collision.preset,
          x: s.x,
          y: s.y,
          waveGain: s.waveGain,
          targetKind: "resident"
        });
      }),
      {
        residentEventCount: n.length,
        queuedEventCount: n.length,
        directEventCount: 0,
        quantized: !0
      }
    );
  }
  return (
    n.forEach((r) => {
      const a = nO({
        eventSoundSelectionId: r.soundSelectionId,
        elasticPitchEnabled: r.elasticPitchEnabled,
        fallbackResidentSound: e.config.residentSound
      });
      e.playNexusAgentTone(
        r.freq * a.collision.freqMul,
        jP(e.config, r.amp, a.collision.ampMul),
        e.echoOn && e.delayNode ? e.delayNode : void 0,
        void 0,
        a.collision.preset,
        void 0,
        "resident"
      );
    }),
    { residentEventCount: n.length, queuedEventCount: 0, directEventCount: n.length, quantized: !1 }
  );
}
const E2e = {
    passThroughCount: 5,
    denseFrameMaxIntents: 10,
    strongGainThreshold: 0.68,
    diversityBonus: 0.075
  },
  F2e = (e) => e.particleMute,
  T2e = (e) => e.quantizeOn || e.particleMute;
function oE(e, t) {
  const n = Math.max(0, t.agentVolumes[e.agentIndex] ?? 1),
    r = t.agentEnabled[e.agentIndex] === !1 ? 0 : 1,
    a = e.sourceKind === "sector" ? 1.035 : 1,
    o = t.performancePolicy?.preferDiverseImpacts
      ? 1 + (t.performancePolicy.diversityBonus ?? 0)
      : 1;
  return r * a * o * Math.pow(Math.max(0, e.waveGain), 1.35) * Math.sqrt(Math.max(0.01, n));
}
function L2e(e, t) {
  const n = { ...E2e, ...(t.performancePolicy ?? {}) },
    r = e.filter((g) => t.agentEnabled[g.agentIndex] !== !1 && oE(g, t) > 0);
  if (r.length <= n.passThroughCount) return r.length;
  const a = Math.max(
      0,
      Math.min(
        1,
        (r.length - n.passThroughCount) / Math.max(1, n.denseFrameMaxIntents + n.passThroughCount)
      )
    ),
    o = DH(t.performancePolicy, a, "audio-intent"),
    i = (g, y = n.passThroughCount) =>
      Math.min(r.length, Math.max(Math.max(1, y), Math.round(g * o)));
  if (n.crisisMode === "off")
    return i(
      Math.min(r.length, Math.max(n.passThroughCount, n.denseFrameMaxIntents)),
      n.passThroughCount
    );
  const s = r.filter((g) => g.waveGain >= n.strongGainThreshold).length,
    l = n.passThroughCount + Math.floor(Math.sqrt(r.length)),
    c = Math.ceil(s * 0.5),
    d = n.smoothBeforeThin ? Math.min(3, Math.ceil((n.maxMicroDelayMs ?? 0) / 8)) : 0,
    p =
      n.crisisMode === "quantization-liberation"
        ? Math.min(3, n.liberationMaxEventsPerWindow ?? 0)
        : 0,
    f = Math.min(
      r.length,
      Math.max(1, n.denseFrameMaxIntents),
      Math.max(n.passThroughCount + 1, l + c + d + p)
    ),
    b = n.loadReduction?.preserveStrongImpacts
      ? Math.min(f, Math.max(n.passThroughCount, Math.ceil(s * 0.55)))
      : n.passThroughCount;
  return i(f, b);
}
function B2e(e) {
  const { candidates: t, params: n } = e;
  if (F2e(n) || t.length === 0) return [];
  const r = L2e(t, n);
  if (t.length <= r) return t.filter((s) => n.agentEnabled[s.agentIndex] !== !1);
  const a = [],
    o = new Set(),
    i = [...t]
      .filter((s) => n.agentEnabled[s.agentIndex] !== !1)
      .sort((s, l) => oE(l, n) - oE(s, n));
  for (const s of i) {
    if (a.length >= r) break;
    o.has(s.agentIndex) || (a.push(s), o.add(s.agentIndex));
  }
  for (const s of i) {
    if (a.length >= r) break;
    a.includes(s) || a.push(s);
  }
  return a.sort((s, l) => s.agentIndex - l.agentIndex);
}
function D2e(e) {
  const { candidate: t, params: n, onParticleTone: r } = e,
    { agent: a, agentIndex: o, targetFreq: i, waveGain: s } = t;
  if (
    ((a.lastAudioIntentHit = t.frameNowMs),
    (a.lastAudioIntentAudioTimeSec = t.audioTimeSec),
    (a.lastAudioIntentGain = s),
    (a.lastAudioIntentX = t.x),
    (a.lastAudioIntentY = t.y),
    T2e(n))
  )
    return;
  const l = n.particleVolume * (n.agentVolumes[o] ?? 1) * Math.pow(s, 2.2),
    c = NT({ rootFreq: i, ratio: a.ratio, minHz: 80, maxHz: 2400 });
  r({
    agentIndex: o,
    playbackFreq: c.playbackFreq,
    rootFreq: c.rootFreq,
    volume: l,
    position: { x: t.x, y: t.y }
  });
}
const _9 = {
  maxImpactRipples: 260,
  maxAgentSpeed: 2.5,
  hitCooldownMs: 400,
  shellThicknessPx: 8,
  impactRippleMaxRadius: 64,
  impactRippleMinLife: 0.02,
  impactRippleRadiusStep: 1.85,
  impactRippleLifeStep: 0.046,
  historyLimit: 25,
  edgeMarginPx: 50,
  edgePush: 0.1,
  randomDrift: 0.15,
  attractorRadiusPx: 250,
  attractorStrength: 0.04
};
function rO(e) {
  const t = bj(e.params.particleSystem, e.agentIndex, e.state.agents.length);
  e.state.impactRipples.push({ x: e.x, y: e.y, radius: 2, life: 1, hue: t });
  const n = e.state.impactRipples.length - _9.maxImpactRipples;
  n > 0 && e.state.impactRipples.splice(0, n);
}
function N2e(e) {
  const {
      state: t,
      params: n,
      frameNowMs: r,
      particleMotionScale: a,
      waveMotionScale: o,
      baseWaveSpeed: i,
      targetFreq: s,
      installationAttractors: l,
      fieldWidth: c,
      fieldHeight: d,
      audioNowSec: p,
      onParticleTone: f
    } = e,
    b = _9,
    g = i * o,
    y = [],
    w = a;
  if (t.impactRipples.length) {
    let irW = 0;
    for (let k = 0; k < t.impactRipples.length; k += 1) {
      const I = t.impactRipples[k];
      if (I.life > b.impactRippleMinLife && I.radius < b.impactRippleMaxRadius) {
        I.radius += b.impactRippleRadiusStep * a;
        I.life -= b.impactRippleLifeStep * a;
        t.impactRipples[irW++] = I;
      }
    }
    t.impactRipples.length = irW;
  }
  for (let k = 0; k < t.agents.length; k += 1) {
    const I = t.agents[k];
    ((I.vx += (Math.random() - 0.5) * b.randomDrift * w),
      (I.vy += (Math.random() - 0.5) * b.randomDrift * w));
    for (let O = 0; O < l.length; O += 1) {
      const T = l[O],
        _ = T.x - I.x,
        G = T.y - I.y,
        j = Math.max(1, Math.hypot(_, G));
      if (j < b.attractorRadiusPx) {
        const N = b.attractorStrength * T.weight * w;
        ((I.vx += (_ / j) * N), (I.vy += (G / j) * N));
      }
    }
    for (let O = 0; O < t.ripples.length; O += 1) {
      const T = t.ripples[O],
        _ = T.x - I.x,
        G = T.y - I.y,
        j = Math.hypot(_, G),
        N = T.prevRadius ?? Math.max(0, T.radius - g);
      if (!AM(j, N, T.radius, b.shellThicknessPx) || r - I.lastHit <= b.hitCooldownMs) continue;
      const W = xM(j, N, T.radius);
      ((I.lastHit = r),
        (I.lastHitAudioTimeSec = p()),
        rO({ state: t, params: n, agentIndex: k, x: I.x, y: I.y }));
      const V = T.maxRadius > 0 ? (N + (T.radius - N) * W) / T.maxRadius : 0,
        U = Ex(V, T.decay);
      ((I.lastHitGain = U),
        (I.lastHitX = I.x),
        (I.lastHitY = I.y),
        (I.vx -= (_ / Math.max(1, j)) * 3),
        (I.vy -= (G / Math.max(1, j)) * 3),
        (t.wobble = Math.min(1, t.wobble + 0.35)),
        y.push({
          agent: I,
          agentIndex: k,
          frameNowMs: r,
          audioTimeSec: I.lastHitAudioTimeSec ?? p(),
          waveGain: U,
          x: I.x,
          y: I.y,
          targetFreq: s,
          sourceKind: "ripple"
        }));
    }
    for (let O = 0; O < t.sectorPulses.length; O += 1) {
      const T = t.sectorPulses[O];
      if (T.hitAgents.includes(k)) continue;
      const _ = I.x - T.x,
        G = I.y - T.y,
        j = Math.hypot(_, G),
        N = T.prevRadius ?? Math.max(0, T.radius - g);
      if (!AM(j, N, T.radius, b.shellThicknessPx)) continue;
      const W = k9(T.direction),
        V = Math.PI / 4,
        U = Math.atan2(G, _),
        H = C9(U, W);
      if (Math.abs(H) > V) continue;
      const q = xM(j, N, T.radius);
      (T.hitAgents.push(k),
        (I.lastHit = r),
        (I.lastHitAudioTimeSec = p()),
        rO({ state: t, params: n, agentIndex: k, x: I.x, y: I.y }));
      const K = T.maxRadius > 0 ? (N + (T.radius - N) * q) / T.maxRadius : 0,
        Y = Ex(K, T.decay);
      ((I.lastHitGain = Y),
        (I.lastHitX = I.x),
        (I.lastHitY = I.y),
        (I.vx += (_ / Math.max(1, j)) * 3),
        (I.vy += (G / Math.max(1, j)) * 3),
        (t.wobble = Math.min(1, t.wobble + 0.35)),
        y.push({
          agent: I,
          agentIndex: k,
          frameNowMs: r,
          audioTimeSec: I.lastHitAudioTimeSec ?? p(),
          waveGain: Y,
          x: I.x,
          y: I.y,
          targetFreq: s,
          sourceKind: "sector"
        }));
    }
    const E = Math.hypot(I.vx, I.vy);
    E > b.maxAgentSpeed &&
      ((I.vx = (I.vx / E) * b.maxAgentSpeed), (I.vy = (I.vy / E) * b.maxAgentSpeed));
    ((I.previousX = I.x),
      (I.previousY = I.y),
      (I.x += I.vx * a),
      (I.y += I.vy * a),
      I.x < b.edgeMarginPx && (I.vx += b.edgePush * w),
      I.x > c - b.edgeMarginPx && (I.vx -= b.edgePush * w),
      I.y < b.edgeMarginPx && (I.vy += b.edgePush * w),
      I.y > d - b.edgeMarginPx && (I.vy -= b.edgePush * w));
    if (I.history.length >= b.historyLimit) {
      const pt = I.history.shift();
      pt.x = I.x;
      pt.y = I.y;
      I.history.push(pt);
    } else I.history.push({ x: I.x, y: I.y });
  }
  const R = B2e({ candidates: y, params: n });
  for (const k of R) D2e({ candidate: k, params: n, onParticleTone: f });
}
const __xenAgentHueCache = { sig: "", hues: [] },
  __xenAgentLabelCache = new Map();
function __xenAgentLabelSprite(label, key, fillStyle) {
  let entry = __xenAgentLabelCache.get(key);
  if (entry) return entry;
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  if (__xenAgentLabelCache.size > 512) __xenAgentLabelCache.clear();
  const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
  const txt = String(label ?? "");
  const cv = document.createElement("canvas");
  const c = cv.getContext("2d");
  if (!c) return null;
  c.font = "10px monospace";
  const w = Math.max(8, Math.ceil(c.measureText(txt).width) + 4),
    h = 14;
  cv.width = Math.ceil(w * dpr);
  cv.height = Math.ceil(h * dpr);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.font = "10px monospace";
  c.textBaseline = "alphabetic";
  c.fillStyle = fillStyle;
  c.fillText(txt, 1, 11);
  entry = { cv, w, h, baseY: 11 };
  __xenAgentLabelCache.set(key, entry);
  return entry;
}
let __xenAgentPx = new Float32Array(32),
  __xenAgentPy = new Float32Array(32),
  __xenAgentEn = new Uint8Array(32),
  __xenGridYs = new Float64Array(96);
function O2e(e) {
  const { ctx: t, state: n, params: r, frameNowMs: a, t: o } = e;
  if (n.impactRipples.length) {
    t.lineWidth = 1.15;
    for (let i = 0; i < n.impactRipples.length; i += 1) {
      const s = n.impactRipples[i],
        la = Math.max(0, s.life);
      if (la <= 0.005) continue;
      (t.beginPath(),
        t.arc(s.x, s.y, s.radius, 0, Math.PI * 2),
        (t.strokeStyle =
          s.hue === null
            ? `rgba(255, 255, 255, ${(la * 0.9).toFixed(2)})`
            : `hsla(${s.hue}, 92%, 64%, ${(la * 0.86).toFixed(2)})`),
        t.stroke());
    }
  }
  if (n.agents.length) {
    const alpha = Math.max(0, Math.min(1, e.presentationAlpha ?? 1)),
      aLen = n.agents.length,
      hSig = r.particleSystem + "|" + aLen;
    if (__xenAgentHueCache.sig !== hSig) {
      const hs = new Array(aLen);
      for (let i = 0; i < aLen; i += 1) hs[i] = bj(r.particleSystem, i, aLen) ?? 220;
      __xenAgentHueCache.sig = hSig;
      __xenAgentHueCache.hues = hs;
    }
    const hues = __xenAgentHueCache.hues;
    let hasDisTrail = false,
      hasDisDot = false,
      usedSprite = false;
    if (__xenAgentPx.length < aLen) {
      __xenAgentPx = new Float32Array(aLen);
      __xenAgentPy = new Float32Array(aLen);
      __xenAgentEn = new Uint8Array(aLen);
    }
    const pxs = __xenAgentPx,
      pys = __xenAgentPy,
      enFlags = __xenAgentEn;
    for (let i = 0; i < aLen; i += 1) {
      const s = n.agents[i],
        px = (s.previousX ?? s.x) + (s.x - (s.previousX ?? s.x)) * alpha,
        py = (s.previousY ?? s.y) + (s.y - (s.previousY ?? s.y)) * alpha;
      pxs[i] = px;
      pys[i] = py;
      const enabled = r.agentEnabled?.[i] !== !1 ? 1 : 0;
      enFlags[i] = enabled;
      if (!enabled) {
        if (s.history.length > 1) hasDisTrail = true;
        hasDisDot = true;
      }
    }
    if (hasDisTrail) {
      t.beginPath();
      for (let i = 0; i < aLen; i += 1) {
        if (enFlags[i]) continue;
        const s = n.agents[i];
        if (s.history.length > 1) {
          t.moveTo(s.history[0].x, s.history[0].y);
          for (let d = 1; d < s.history.length; d += 1)
            t.lineTo(
              d === s.history.length - 1 ? pxs[i] : s.history[d].x,
              d === s.history.length - 1 ? pys[i] : s.history[d].y
            );
        }
      }
      t.strokeStyle = "rgba(90,92,102,0.065)";
      t.lineWidth = 1;
      t.stroke();
    }
    if (hasDisDot) {
      t.beginPath();
      for (let i = 0; i < aLen; i += 1) {
        if (enFlags[i]) continue;
        const px = pxs[i],
          py = pys[i];
        t.moveTo(px + 4, py);
        t.arc(px, py, 4, 0, Math.PI * 2);
      }
      t.fillStyle = "rgba(65,70,82,0.35)";
      t.fill();
    }
    t.lineWidth = 3;
    for (let i = 0; i < aLen; i += 1) {
      const s = n.agents[i],
        px = pxs[i],
        py = pys[i],
        l = hues[i],
        enabled = enFlags[i] === 1;
      if (enabled && s.history.length > 1) {
        (t.beginPath(), t.moveTo(s.history[0].x, s.history[0].y));
        for (let d = 1; d < s.history.length; d += 1)
          t.lineTo(
            d === s.history.length - 1 ? px : s.history[d].x,
            d === s.history.length - 1 ? py : s.history[d].y
          );
        ((t.strokeStyle = `hsla(${l}, 88%, 68%, ${(0.13 + Math.sin(o * 2 + s.phase) * 0.1).toFixed(2)})`),
          t.stroke());
      }
      const c = enabled ? Math.max(0, 1 - (a - s.lastHit) * 0.002) : 0;
      if (enabled) {
        const cL = (72 + c * 10) | 0,
          cA = (0.38 + c * 0.58).toFixed(2);
        ((t.fillStyle = `hsla(${l}, 90%, ${cL}%, ${cA})`),
          t.beginPath(),
          t.arc(px, py, 4 + c * 3, 0, Math.PI * 2),
          t.fill());
      }
      const hot = c > 0.2 ? 1 : 0,
        spKey = enabled ? `${s.label}|${l}|${hot}` : `${s.label}|dis`,
        sp = __xenAgentLabelSprite(
          s.label,
          spKey,
          enabled ? `hsl(${l}, 98%, ${hot ? 88 : 82}%)` : "rgb(113,117,129)"
        );
      if (sp) {
        usedSprite = true;
        t.globalAlpha = enabled ? 0.34 + c * 0.66 : 0.48;
        t.drawImage(sp.cv, Math.round(px + 7), Math.round(py + 4 - sp.baseY), sp.w, sp.h);
      } else {
        t.font = "10px monospace";
        t.fillStyle = enabled
          ? `hsla(${l}, 98%, ${82 + c * 8}%, ${0.34 + c * 0.66})`
          : "rgba(113,117,129,0.48)";
        t.fillText(s.label, px + 8, py + 4);
      }
    }
    if (usedSprite) t.globalAlpha = 1;
  }
}
function _2e(e) {
  N2e({
    state: e.state,
    params: e.params,
    frameNowMs: e.frameNowMs,
    particleMotionScale: e.particleMotionScale,
    waveMotionScale: e.waveMotionScale,
    baseWaveSpeed: e.baseWaveSpeed,
    targetFreq: e.targetFreq,
    installationAttractors: e.installationAttractors,
    fieldWidth: e.fieldWidth,
    fieldHeight: e.fieldHeight,
    audioNowSec: e.audioNowSec,
    onParticleTone: (t) => {
      e.playNexusAgentTone(
        t.playbackFreq,
        t.volume,
        e.echoOn && e.delayNode ? e.delayNode : void 0,
        void 0,
        void 0,
        t.position,
        "particle",
        t.rootFreq,
        { agentIndex: t.agentIndex }
      );
    }
  });
}
function z2e(e) {
  O2e({
    ctx: e.ctx,
    state: e.state,
    params: e.params,
    frameNowMs: e.frameNowMs,
    t: e.t,
    presentationAlpha: e.presentationAlpha
  });
}
const j2e = {
    nominalFrameMs: 1e3 / 60,
    presentationHalfLifeMs: 42,
    maxCatchupFramesPerFrame: 3.4,
    softLagPx: 18,
    hardLagPx: 54
  },
  aO = (e, t) => (Number.isFinite(e) ? e : t),
  Of = (e, t, n) => Math.min(n, Math.max(t, e));
function oO(e) {
  const t = j2e,
    n = Of(aO(e.rawFrameMs, t.nominalFrameMs), 0, 96),
    r = Of(aO(e.displayRadius, e.previousTruthRadius), 0, e.maxRadius + 16),
    a = Of(e.truthRadius, 0, e.maxRadius + 16);
  if (a <= r) return a;
  const o = 1 - Math.pow(0.5, n / t.presentationHalfLifeMs),
    i = r + (a - r) * Of(o, 0, 1),
    s = Of(n / t.nominalFrameMs, 1, t.maxCatchupFramesPerFrame),
    l = Math.max(e.baseWaveSpeed, e.baseWaveSpeed * s + t.softLagPx * 0.06);
  let c = Math.min(a, Math.min(i, r + l));
  return (a - c > t.hardLagPx && (c = a - t.hardLagPx), Of(c, 0, e.maxRadius + 16));
}
function iO(e, t) {
  if (!Number.isFinite(e ?? NaN)) return null;
  const n = e,
    r = t - n;
  return r < 5.5 ? null : n + r * 0.52;
}
function G2e(e) {
  const { ctx: t, state: n, clockState: r, frameNowMs: a } = e,
    o = ihe(r, a),
    i = o.steps;
  return {
    fieldStepFrame: o,
    fieldSteps: i,
    advanceFieldWaveStep: (c) => {
      if (n.ripples.length) {
        let w = 0;
        for (let j = 0; j < n.ripples.length; j++) {
          const d = n.ripples[j];
          if (d.life > 0 && d.radius <= d.maxRadius + 16) {
            const p = d.radius;
            d.prevRadius = p;
            d.radius = Math.min(d.maxRadius + 16, p + ny * c);
            d.life = Math.max(0, 1 - d.radius / Math.max(1, d.maxRadius));
            n.ripples[w++] = d;
          }
        }
        n.ripples.length = w;
      }
      if (n.sectorPulses.length) {
        let w = 0;
        for (let j = 0; j < n.sectorPulses.length; j++) {
          const d = n.sectorPulses[j];
          if (d.life > 0.01 && d.radius <= d.maxRadius + 16) {
            const p = d.radius;
            d.prevRadius = p;
            d.radius = Math.min(d.maxRadius + 16, p + ny * c);
            d.life = Math.max(0, 1 - d.radius / Math.max(1, d.maxRadius));
            n.sectorPulses[w++] = d;
          }
        }
        n.sectorPulses.length = w;
      }
    },
    renderFieldWaves: () => {
      for (let ri = 0; ri < n.ripples.length; ri++) {
        const c = n.ripples[ri],
          d = c.displayRadius ?? c.prevRadius ?? c.radius;
        ((c.displayPrevRadius = d),
          (c.displayRadius = oO({
            displayRadius: c.displayRadius,
            previousTruthRadius: c.prevRadius ?? c.radius,
            truthRadius: c.radius,
            rawFrameMs: o.rawFrameMs,
            maxRadius: c.maxRadius,
            baseWaveSpeed: ny
          })));
        const p = c.displayRadius ?? c.radius,
          f = Math.max(0, 1 - p / Math.max(1, c.maxRadius)),
          b = c.maxRadius > 0 ? p / c.maxRadius : 0,
          g = Ex(b, c.decay),
          y = iO(c.displayPrevRadius, p);
        (y !== null &&
          (t.beginPath(),
          t.arc(c.x, c.y, y, 0, Math.PI * 2),
          (t.strokeStyle = `rgba(200, 150, 255, ${Math.max(0, f * g * 0.32)})`),
          (t.lineWidth = 1 + g * 1.2),
          t.stroke()),
          t.beginPath(),
          t.arc(c.x, c.y, p, 0, Math.PI * 2),
          (t.strokeStyle = `rgba(200, 150, 255, ${Math.max(0, f * g)})`),
          (t.lineWidth = 1.5 + g * 1.8),
          t.stroke());
      }
      for (let si = 0; si < n.sectorPulses.length; si++) {
        const c = n.sectorPulses[si],
          d = c.displayRadius ?? c.prevRadius ?? c.radius;
        ((c.displayPrevRadius = d),
          (c.displayRadius = oO({
            displayRadius: c.displayRadius,
            previousTruthRadius: c.prevRadius ?? c.radius,
            truthRadius: c.radius,
            rawFrameMs: o.rawFrameMs,
            maxRadius: c.maxRadius,
            baseWaveSpeed: ny
          })));
        const p =
            c.direction === "right"
              ? 0
              : c.direction === "up"
                ? -Math.PI / 2
                : c.direction === "left"
                  ? Math.PI
                  : Math.PI / 2,
          f = Math.PI / 4,
          b = p - f,
          g = p + f,
          y = c.displayRadius ?? c.radius,
          x = Math.max(0, 1 - y / Math.max(1, c.maxRadius)),
          A = c.maxRadius > 0 ? y / c.maxRadius : 0,
          M = Ex(A, c.decay),
          v = iO(c.displayPrevRadius, y);
        (t.save(),
          v !== null &&
            ((t.strokeStyle = `rgba(196, 181, 253, ${Math.max(0, x * M * 0.32)})`),
            (t.lineWidth = 1 + M * 1.2),
            t.beginPath(),
            t.arc(c.x, c.y, v, b, g),
            t.stroke()),
          (t.strokeStyle = `rgba(196, 181, 253, ${Math.max(0, x * M)})`),
          (t.lineWidth = 1.5 + M * 1.8),
          t.beginPath(),
          t.arc(c.x, c.y, y, b, g),
          t.stroke(),
          t.restore());
      }
    }
  };
}
function H2e(e) {
  const {
      ctx: t,
      state: n,
      params: r,
      frameNowMs: a,
      t: o,
      targetFreq: i,
      fieldClockState: s,
      installationSharedFieldActive: l,
      topologyRefs: c,
      installationFieldConfigRef: d,
      performanceCrisisRuntimePolicy: p,
      audioCtx: f,
      audioCtxRef: b,
      playNexusAgentTone: g,
      gridTempoBpm: y,
      quantizeGrid: x,
      particleQuantizeReferenceBars: A,
      quantizeAnchorRef: M,
      waveCollisionQueueRef: v
    } = e,
    {
      fieldStepFrame: w,
      fieldSteps: R,
      advanceFieldWaveStep: k,
      renderFieldWaves: I
    } = G2e({ ctx: t, state: n, clockState: s, frameNowMs: a }),
    E = l ? { x: (c.current.cursor.x / mu) * vr, y: (c.current.cursor.y / tc) * ir } : null,
    F = P2e({
      active: l && d.current.residentsEnabled,
      config: d.current,
      cursor: { x: n.cursorX, y: n.cursorY },
      oscillatorBall: E
    });
  __XenNodalSurfaces.warmWaveField(b.current ?? f);
  if (n.ripples.length || n.sectorPulses.length)
    __XenNodalSurfaces.warmParticleField(n.agents, i, b.current ?? f, e, ny, k9);
  for (const L of R)
    (k(L.motionScale),
      _2e({
        ctx: t,
        state: n,
        params: {
          particleSystem: r.particleSystem,
          particleVolume: r.particleVolume,
          agentVolumes: r.agentVolumes,
          agentEnabled: r.agentEnabled,
          quantizeOn: r.quantizeOn,
          particleMute: r.particleMute,
          echoOn: r.echoOn,
          performancePolicy: p.particles
        },
        frameNowMs: L.nowMs,
        t: o,
        particleMotionScale: L.motionScale,
        waveMotionScale: L.motionScale,
        baseWaveSpeed: ny,
        targetFreq: i,
        installationAttractors: F,
        fieldWidth: vr,
        fieldHeight: ir,
        audioNowSec: () => Ii(b.current ?? f),
        playNexusAgentTone: g,
        echoOn: r.echoOn,
        delayNode: n.delayNode,
        noUiChangedByBoundary: !0,
        noParticlePolicyRewrite: !0,
        noResidentTrafficPolicyOwnedHere: !0,
        noWellenstarterOrRootFollowPolicyOwnedHere: !0,
        noStableLanePolicyOwnedHere: !0
      }));
  if (w.reset)
    for (const agent of n.agents) {
      agent.previousX = agent.x;
      agent.previousY = agent.y;
    }
  (I(),
    z2e({
      ctx: t,
      state: n,
      params: {
        particleSystem: r.particleSystem,
        particleVolume: r.particleVolume,
        agentVolumes: r.agentVolumes,
        agentEnabled: r.agentEnabled,
        quantizeOn: r.quantizeOn,
        particleMute: r.particleMute,
        echoOn: r.echoOn,
        performancePolicy: p.particles
      },
      frameNowMs: a,
      t: o,
      particleMotionScale: w.motionScale,
      waveMotionScale: w.motionScale,
      presentationAlpha: w.renderAlpha,
      echoOn: r.echoOn,
      delayNode: n.delayNode
    }),
    I2e({
      active: l && d.current.residentsEnabled,
      config: d.current,
      nodes: c.current.nodes,
      oscillatorBall: E,
      sourceWidth: mu,
      sourceHeight: tc,
      targetWidth: vr,
      targetHeight: ir,
      ripples: n.ripples,
      sectorPulses: n.sectorPulses,
      nowMs: a,
      targetFreq: i,
      quantizeOn: r.quantizeOn,
      audioCtx: b.current ?? f,
      gridTempoBpm: y,
      quantizeGrid: x,
      particleQuantizeReferenceBars: A,
      quantizeAnchorRef: M,
      waveCollisionQueueRef: v,
      echoOn: r.echoOn,
      delayNode: n.delayNode,
      playNexusAgentTone: g,
      noUiChangedByBoundary: !0,
      noFrameOrderMoved: !0,
      noQuantizeAnchorRewrite: !0,
      noQueuePolicyRewrite: !0,
      noDirectVsQueuedBranchCollapse: !0,
      noResidentSoundNormalization: !0,
      noWellenstarterOrRootFollowPolicyOwnedHere: !0,
      noStableLanePolicyOwnedHere: !0
    }));
} /* ROOM5-02: the Main Room grid layer (cursor glow, dashed line to the ball, ball, grid lines with the green snapped line, left degree triangles
   with labels) moved verbatim out of V2e so that the Live Room and Room V draw it with ONE implementation. Geometry is passed in:
   width of a line, y of a frequency, frequency of a y. Returns false when the grid is switched off (V2e then skips the rest, as before). */
/* ROOM5-06: the triangle under the cursor is always visible (also when muted): a short guide line, a larger triangle with a bright outline.
   Filled = sounding (a click mutes it), hollow = muted (a click unmutes it). Shared by the Live Room and Room V. */
function __xenDrawGridHandleHover(t, y, muted) {
  t.save();
  t.lineWidth = 1.5;
  t.strokeStyle = muted ? "rgba(255, 170, 170, 0.5)" : "rgba(190, 230, 255, 0.5)";
  t.beginPath();
  t.moveTo(0, y);
  t.lineTo(64, y);
  t.stroke();
  t.beginPath();
  t.moveTo(21, y);
  t.lineTo(0, y - 8);
  t.lineTo(0, y + 8);
  t.closePath();
  if (muted) {
    t.fillStyle = "rgba(255, 110, 110, 0.12)";
  } else {
    t.fillStyle = "rgba(170, 225, 255, 0.95)";
  }
  t.fill();
  t.lineWidth = 1.6;
  t.strokeStyle = muted ? "rgba(255, 180, 180, 0.95)" : "rgba(255, 255, 255, 0.9)";
  t.stroke();
  t.restore();
}
/* Notes that sound right now, drawn over the grid in pink/violet: the green line stays "the last one moved", these are all the others that are active
   (Hold, chords, several keys). ONE painter for the Live Room (keys held down) and Room V (its active notes); geo = {len, yOf(hz)}, notesHz = iterable of Hz. */
const __xenGridGradCache = new WeakMap(),
  __xenGridWinCache = { sig: "", j: [] },
  __xenGridStaticCache = new WeakMap(),
  __xenBassStaticCache = new WeakMap();
let __xenCursorGlowCv = null;
function __xenCursorGlowSprite() {
  if (__xenCursorGlowCv) return __xenCursorGlowCv;
  if (typeof document === "undefined" || typeof document.createElement !== "function") return null;
  const cv = document.createElement("canvas");
  cv.width = 240;
  cv.height = 240;
  const c = cv.getContext("2d");
  if (!c) return null;
  const g = c.createRadialGradient(120, 120, 0, 120, 120, 120);
  g.addColorStop(0, "rgba(220, 180, 255, 0.15)");
  g.addColorStop(1, "rgba(220, 180, 255, 0)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(120, 120, 120, 0, Math.PI * 2);
  c.fill();
  __xenCursorGlowCv = cv;
  return cv;
}
function __xenGridGrads(ctx) {
  let c = __xenGridGradCache.get(ctx);
  if (!c) {
    c = {
      mainKey: "",
      mainGrad: null,
      bassKey: 0,
      bassLine: null,
      bassMutedLine: null,
      bassPlayedLine: null,
      snapKey: "",
      snapGrad: null,
      activeKey: 0,
      activeGrad: null
    };
    __xenGridGradCache.set(ctx, c);
  }
  return c;
}
function __xenSnapLineGrad(ctx, vr, B, Y) {
  const gc = __xenGridGrads(ctx),
    bQ = Math.round(B * 64),
    yQ = Math.round(Y * 24),
    sKey = vr + "|" + bQ + "|" + yQ;
  if (gc.snapKey === sKey && gc.snapGrad) return gc.snapGrad;
  const bV = bQ / 64,
    yV = yQ / 24,
    J = `rgba(165, 255, 190, ${(0.3 + 0.44 * yV).toFixed(3)})`,
    Z = `rgba(145, 235, 165, ${(0.22 + 0.2 * yV).toFixed(3)})`,
    te = ctx.createLinearGradient(0, 0, vr, 0),
    X = Me(bV - 0.16, 0, 1),
    Q = Me(bV + 0.16, 0, 1);
  te.addColorStop(0, Z);
  te.addColorStop(X, Z);
  te.addColorStop(bV, J);
  te.addColorStop(Q, Z);
  te.addColorStop(1, Z);
  gc.snapKey = sKey;
  gc.snapGrad = te;
  return te;
}
function __xenPaintActiveNotes(g, geo, notesHz, markY) {
  const len = geo.len;
  let on = false;
  for (const hz of notesHz) {
    const y = geo.yOf(hz);
    if (!Number.isFinite(y)) continue;
    if (!on) {
      g.save();
      g.lineWidth = 2;
      on = true;
      const gc = __xenGridGrads(g);
      if (gc.activeKey !== len || !gc.activeGrad) {
        const gr = g.createLinearGradient(0, 0, len, 0);
        gr.addColorStop(0, "rgba(255,115,220,.9)");
        gr.addColorStop(0.5, "rgba(200,120,255,.5)");
        gr.addColorStop(1, "rgba(255,115,220,.9)");
        gc.activeKey = len;
        gc.activeGrad = gr;
      }
      g.strokeStyle = gc.activeGrad;
      g.fillStyle = "rgba(255,130,225,.95)";
    }
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(len, y);
    g.stroke();
    if (Math.abs(y - markY) > 2) {
      g.beginPath();
      g.moveTo(15, y);
      g.lineTo(0, y - 5.5);
      g.lineTo(0, y + 5.5);
      g.closePath();
      g.fill();
    }
  }
  if (on) g.restore();
}
function __xenDrawMainGridLayer(e, width, yOfFreq, freqOfY) {
  const vr = width,
    Zs = yOfFreq,
    Qa = freqOfY;
  const {
      ctx: t,
      state: n,
      params: r,
      t: a,
      focusCursorRef: o,
      getVisibleGridLines: i,
      activeGridLineFreqRef: s,
      activeGridLineSinceRef: l,
      previousGridLineFreqRef: c,
      previousGridLineAtRef: d,
      keyboardWindowOffsetRef: p
    } = e,
    f = o.current,
    b = f.x - n.cursorX,
    g = f.y - n.cursorY,
    y = Math.hypot(b, g),
    glow = __xenCursorGlowSprite(),
    gpuBall =
      t.canvas && typeof t.canvas.__xenSyncGpuBall === "function"
        ? t.canvas.__xenSyncGpuBall
        : null;
  if (glow) {
    t.drawImage(glow, n.cursorX - 120, n.cursorY - 120);
  } else {
    const x = t.createRadialGradient(n.cursorX, n.cursorY, 0, n.cursorX, n.cursorY, 120);
    (x.addColorStop(0, "rgba(220, 180, 255, 0.15)"),
      x.addColorStop(1, "rgba(220, 180, 255, 0)"),
      (t.fillStyle = x),
      t.beginPath(),
      t.arc(n.cursorX, n.cursorY, 120, 0, Math.PI * 2),
      t.fill());
  }
  if (
    (y > 2.5 &&
      (t.save(),
      (t.strokeStyle = `rgba(150, 210, 255, ${Me(0.14 + y / 180, 0.16, 0.34)})`),
      (t.lineWidth = 1),
      t.setLineDash([4, 4]),
      t.beginPath(),
      t.moveTo(f.x, f.y),
      t.lineTo(n.cursorX, n.cursorY),
      t.stroke(),
      t.restore()),
    gpuBall
      ? gpuBall(n.cursorX, n.cursorY, vr, ir, 1 + Math.sin(a * 5) * 0.18)
      : ((t.fillStyle = "rgba(6, 8, 12, 0.98)"),
        (t.strokeStyle = "rgba(214, 226, 242, 0.58)"),
        (t.lineWidth = 1.1),
        t.beginPath(),
        t.arc(n.cursorX, n.cursorY, 4.5 + Math.sin(a * 5) * 1.0, 0, Math.PI * 2),
        t.fill(),
        t.stroke()),
    !r.gridOn)
  ) {
    s.current = null;
    l.current = 0;
    c.current = null;
    d.current = 0;
    return false;
  }
  const A = i(),
    M = performance.now(),
    handleHover =
      __XenGridHandles.drag.step !== null
        ? (A.find((row) => row.stepIndex === __XenGridHandles.drag.step) ?? null)
        : __XenGridHandles.hit(A, Zs, f.x, f.y);
  if (r.lockCursorToGrid) {
    const W = Qa(n.cursorY),
      V = Zs(W);
    let U = null,
      H = Number.POSITIVE_INFINITY;
    for (const q of A) {
      if (r.cursorSnapAll !== !0 && (q.manualMuted || q.modeMuted)) continue;
      /* PSY-SNAP-02: same rule as the snap itself */ const K = Zs(q.freq),
        Y = Math.abs(K - V);
      Y < H && ((H = Y), (U = q.freq));
    }
    if (U !== null) {
      const q = s.current;
      (q === null || Math.abs(q - U) > 0.001) &&
        (q !== null && ((c.current = q), (d.current = M)), (s.current = U), (l.current = M));
    }
  } else
    (s.current !== null && ((c.current = s.current), (d.current = M)),
      (s.current = null),
      (l.current = 0));
  const v = s.current,
    w = l.current,
    R = c.current,
    k = d.current,
    I = v !== null ? Zs(v) : null,
    E = w > 0 ? Me((M - w) / 1e3, 0, 1) : 0,
    F = R !== null ? Zs(R) : null,
    L = k > 0 ? Me(1 - (M - k) / 135, 0, 1) : 0,
    B = Me(n.cursorX / vr, 0, 1),
    O = 0.92 + 0.08 * (0.5 + 0.5 * Math.sin(M * 0.007)),
    wOff = Math.round(p.current),
    winSig =
      r.gridBase +
      "|" +
      r.gridTuning +
      "|" +
      wOff +
      "|" +
      (r.resonanceHotkeyMode || "") +
      "|" +
      (r.manualGridMutedSteps ? r.manualGridMutedSteps.join(",") : "") +
      "|" +
      (r.manualGridStepOffsets ? r.manualGridStepOffsets.join(",") : "");
  if (__xenGridWinCache.sig !== winSig) {
    const T = uw(r.gridBase, r.gridTuning, r.manualGridMutedSteps, r.manualGridStepOffsets),
      _ = Math.max(0, Math.min(wOff, Math.max(0, T.length - 1))),
      G = Math.max(
        _,
        Math.min(T.length - 1, _ + __xenMainKeyboardWindowSize(r.resonanceHotkeyMode) - 1)
      );
    __xenGridWinCache.sig = winSig;
    __xenGridWinCache.j = T.slice(_, G + 1);
  }
  const j = __xenGridWinCache.j,
    N = (W) => {
      for (let idx = 0; idx < j.length; idx += 1) if (Math.abs(j[idx] - W) < 0.12) return true;
      return false;
    };
  let maxY = ir,
    rH1 = 2166136261,
    rH2 = 5381;
  if (__xenGridYs.length < A.length) __xenGridYs = new Float64Array(A.length);
  const ys = __xenGridYs;
  for (let idx = 0; idx < A.length; idx += 1) {
    const W = A[idx],
      V = Zs(W.freq);
    ys[idx] = V;
    if (V + 20 > maxY) maxY = V + 20;
    const qy = Math.round(V * 4),
      mBits =
        (W.manualMuted ? 1 : 0) |
        (W.modeMuted ? 2 : 0) |
        ((W.stepIndex !== void 0 ? W.stepIndex + 1 : 0) << 2),
      lbl = W.label || "",
      ll = lbl.length;
    rH1 = Math.imul(rH1 ^ (qy + ((mBits << 16) | ll)), 16777619);
    rH2 = ((rH2 << 5) + rH2 + qy + (ll ? lbl.charCodeAt(0) + lbl.charCodeAt(ll - 1) * 31 : 0)) | 0;
  }
  const logicalH = Math.max(ir, Math.ceil(maxY));
  const canOffscreen =
    typeof document !== "undefined" && typeof document.createElement === "function";
  if (canOffscreen) {
    let sc = __xenGridStaticCache.get(t);
    const direct1to1 =
      e.edgeLines === undefined &&
      logicalH === ir &&
      t.canvas &&
      t.canvas.width > 0 &&
      t.canvas.height > 0;
    const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    const pw = direct1to1 ? t.canvas.width : Math.max(1, Math.ceil(vr * dpr));
    const ph = direct1to1 ? t.canvas.height : Math.max(1, Math.ceil(logicalH * dpr));
    const sx = pw / vr,
      sy = ph / logicalH;
    const edgeFlag = e.edgeLines ? 1 : 0;
    if (!sc) {
      const cv = document.createElement("canvas");
      sc = {
        cv,
        ctx: cv.getContext("2d"),
        pw: 0,
        ph: 0,
        vr: 0,
        logicalH: 0,
        edgeFlag: -1,
        winSig: "",
        len: -1,
        h1: 0,
        h2: 0
      };
      __xenGridStaticCache.set(t, sc);
    }
    if (
      (sc.pw !== pw ||
        sc.ph !== ph ||
        sc.vr !== vr ||
        sc.logicalH !== logicalH ||
        sc.edgeFlag !== edgeFlag ||
        sc.winSig !== winSig ||
        sc.len !== A.length ||
        sc.h1 !== rH1 ||
        sc.h2 !== rH2) &&
      sc.ctx
    ) {
      if (sc.cv.width !== pw || sc.cv.height !== ph) {
        sc.cv.width = pw;
        sc.cv.height = ph;
      }
      const sctx = sc.ctx;
      sctx.save();
      sctx.setTransform(sx, 0, 0, sy, 0, 0);
      sctx.clearRect(0, 0, vr, logicalH);
      sctx.lineWidth = 3;
      sctx.font = "10px monospace";
      sctx.textAlign = "left";
      const ng = sctx.createLinearGradient(0, 0, vr, 0);
      if (e.edgeLines) {
        (ng.addColorStop(0, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.2, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.32, "rgba(255,255,255,0)"),
          ng.addColorStop(0.68, "rgba(255,255,255,0)"),
          ng.addColorStop(0.8, "rgba(255,255,255,.09)"),
          ng.addColorStop(1, "rgba(255,255,255,.11)"));
      } else {
        (ng.addColorStop(0, "rgba(255,255,255,.12)"),
          ng.addColorStop(0.72, "rgba(255,255,255,.12)"),
          ng.addColorStop(1, "rgba(255,255,255,.065)"));
      }
      let hasMuted = false,
        hasNorm = false;
      sctx.beginPath();
      for (let idx = 0; idx < A.length; idx += 1) {
        const W = A[idx];
        if (W.manualMuted || W.modeMuted) {
          hasMuted = true;
          const V = ys[idx];
          sctx.moveTo(0, V);
          sctx.lineTo(vr, V);
        }
      }
      if (hasMuted) {
        sctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
        sctx.stroke();
      }
      sctx.beginPath();
      for (let idx = 0; idx < A.length; idx += 1) {
        const W = A[idx];
        if (!(W.manualMuted || W.modeMuted)) {
          hasNorm = true;
          const V = ys[idx];
          sctx.moveTo(0, V);
          sctx.lineTo(vr, V);
        }
      }
      if (hasNorm) {
        sctx.strokeStyle = ng;
        sctx.stroke();
      }
      for (let idx = 0; idx < A.length; idx += 1) {
        const W = A[idx],
          V = ys[idx],
          U = !!(W.manualMuted || W.modeMuted),
          K = N(W.freq);
        sctx.fillStyle = U
          ? K
            ? "rgba(255, 196, 196, 0.22)"
            : "rgba(255, 160, 160, 0.1)"
          : K
            ? "rgba(235, 245, 255, 0.48)"
            : "rgba(255, 255, 255, 0.24)";
        sctx.fillText(W.label, 20, V - 4);
        if (W.stepIndex !== void 0) {
          sctx.beginPath();
          sctx.moveTo(15, V);
          sctx.lineTo(0, V - 5);
          sctx.lineTo(0, V + 5);
          sctx.closePath();
          sctx.fillStyle = U
            ? K
              ? "rgba(255, 110, 110, 0.42)"
              : "rgba(110, 44, 44, 0.32)"
            : K
              ? "rgba(132, 200, 255, 0.96)"
              : "rgba(86, 126, 168, 0.38)";
          sctx.fill();
        }
      }
      sctx.restore();
      sc.pw = pw;
      sc.ph = ph;
      sc.vr = vr;
      sc.logicalH = logicalH;
      sc.edgeFlag = edgeFlag;
      sc.winSig = winSig;
      sc.len = A.length;
      sc.h1 = rH1;
      sc.h2 = rH2;
    }
    if (direct1to1) {
      t.save();
      t.setTransform(1, 0, 0, 1, 0, 0);
      t.drawImage(sc.cv, 0, 0);
      t.restore();
    } else t.drawImage(sc.cv, 0, 0, vr, logicalH);
    t.lineWidth = 3;
    for (let idx = 0; idx < A.length; idx += 1) {
      const W = A[idx],
        V = ys[idx],
        H = r.lockCursorToGrid && I !== null && Math.abs(V - I) <= 1.4,
        U = (W.manualMuted || W.modeMuted) && !H,
        q = v === null && F !== null && L > 0 && Math.abs(V - F) <= 1.4;
      if (H || q) {
        t.beginPath();
        t.moveTo(0, V);
        t.lineTo(vr, V);
        if (H) {
          t.strokeStyle = __xenSnapLineGrad(t, vr, B, E * O);
        } else {
          const Y = 0.18 + 0.22 * L;
          t.strokeStyle = `rgba(165, 255, 190, ${Y})`;
        }
        t.stroke();
        if (H && W.stepIndex !== void 0) {
          t.beginPath();
          t.moveTo(15, V);
          t.lineTo(0, V - 5);
          t.lineTo(0, V + 5);
          t.closePath();
          t.fillStyle = "rgba(78, 164, 98, 0.92)";
          t.fill();
        }
      }
      if (handleHover !== null && handleHover === W) __xenDrawGridHandleHover(t, V, U);
    }
  } else {
    t.lineWidth = 3;
    ((t.fillStyle = "rgba(255, 255, 255, 0.35)"),
      (t.font = "10px monospace"),
      (t.textAlign = "left"));
    const gc = __xenGridGrads(t),
      mKey = vr + "|" + (e.edgeLines ? 1 : 0);
    if (gc.mainKey !== mKey || !gc.mainGrad) {
      const ng = t.createLinearGradient(0, 0, vr, 0);
      if (e.edgeLines) {
        (ng.addColorStop(0, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.2, "rgba(255,255,255,.14)"),
          ng.addColorStop(0.32, "rgba(255,255,255,0)"),
          ng.addColorStop(0.68, "rgba(255,255,255,0)"),
          ng.addColorStop(0.8, "rgba(255,255,255,.09)"),
          ng.addColorStop(1, "rgba(255,255,255,.11)"));
      } else {
        (ng.addColorStop(0, "rgba(255,255,255,.12)"),
          ng.addColorStop(0.72, "rgba(255,255,255,.12)"),
          ng.addColorStop(1, "rgba(255,255,255,.065)"));
      }
      gc.mainKey = mKey;
      gc.mainGrad = ng;
    }
    const mainLineFade = gc.mainGrad,
      normYs = [],
      mutedYs = [],
      specLines = [];
    for (let idx = 0; idx < A.length; idx += 1) {
      const W = A[idx],
        V = ys[idx],
        H = r.lockCursorToGrid && I !== null && Math.abs(V - I) <= 1.4,
        U = (W.manualMuted || W.modeMuted) && !H,
        q = v === null && F !== null && L > 0 && Math.abs(V - F) <= 1.4;
      if (U) mutedYs.push(V);
      else if (H || q) specLines.push({ V, H, q });
      else normYs.push(V);
    }
    if (mutedYs.length) {
      t.beginPath();
      for (let idx = 0; idx < mutedYs.length; idx += 1) {
        const V = mutedYs[idx];
        t.moveTo(0, V);
        t.lineTo(vr, V);
      }
      t.strokeStyle = "rgba(255, 255, 255, 0.03)";
      t.stroke();
    }
    if (normYs.length) {
      t.beginPath();
      for (let idx = 0; idx < normYs.length; idx += 1) {
        const V = normYs[idx];
        t.moveTo(0, V);
        t.lineTo(vr, V);
      }
      t.strokeStyle = mainLineFade;
      t.stroke();
    }
    for (let idx = 0; idx < specLines.length; idx += 1) {
      const { V, H } = specLines[idx];
      t.beginPath();
      t.moveTo(0, V);
      t.lineTo(vr, V);
      if (H) {
        t.strokeStyle = __xenSnapLineGrad(t, vr, B, E * O);
      } else {
        const Y = 0.18 + 0.22 * L;
        t.strokeStyle = `rgba(165, 255, 190, ${Y})`;
      }
      t.stroke();
    }
    for (let idx = 0; idx < A.length; idx += 1) {
      const W = A[idx],
        V = ys[idx],
        H = r.lockCursorToGrid && I !== null && Math.abs(V - I) <= 1.4,
        U = (W.manualMuted || W.modeMuted) && !H,
        K = N(W.freq);
      t.fillStyle = U
        ? K
          ? "rgba(255, 196, 196, 0.22)"
          : "rgba(255, 160, 160, 0.1)"
        : K
          ? "rgba(235, 245, 255, 0.48)"
          : "rgba(255, 255, 255, 0.24)";
      t.fillText(W.label, 20, V - 4);
      if (W.stepIndex !== void 0) {
        t.beginPath();
        t.moveTo(15, V);
        t.lineTo(0, V - 5);
        t.lineTo(0, V + 5);
        t.closePath();
        t.fillStyle = U
          ? K
            ? "rgba(255, 110, 110, 0.42)"
            : "rgba(110, 44, 44, 0.32)"
          : H
            ? "rgba(78, 164, 98, 0.92)"
            : K
              ? "rgba(132, 200, 255, 0.96)"
              : "rgba(86, 126, 168, 0.38)";
        t.fill();
      }
      if (handleHover !== null && handleHover === W) __xenDrawGridHandleHover(t, V, U);
    }
  }
  /* PSY-SNAP-02: the Keyboard keys held down, pink (the green line stays the mouse / Wave Starter tone) */
  if (!e.edgeLines) __xenPaintActiveNotes(t, { len: vr, yOf: Zs }, __xenHeldKeys.hz(), n.cursorY);
  return true;
}
function V2e(e) {
  if (!__xenDrawMainGridLayer(e, vr, Zs, Qa)) return;
  const { ctx: t, state: n, params: r } = e;
  // Bass Grid runs in the opposite visual direction to Main: strongest at its
  // right-hand degree triangle, monotone fade to the left within the final quarter.
  // This is an independent fade, never a second pass through the Main-line gradient.
  const bassRows = __XenBassGrid.visualRows();
  if (bassRows.length) {
    // One shared cursor reference. Space freezes only the Bass-Grid foundation;
    // on release the right marker immediately rejoins the cursor's current pitch.
    const heldRoot = __xenKeyboardFoundationDetach.rootHz();
    const mainHz = Qa(n.cursorY);
    const foundationHz = heldRoot ?? mainHz;
    const playedBass = __XenBassGrid.activeGrid(r, {
      foundationHz,
      foundationHeld: __xenKeyboardFoundationDetach.isHeld(),
      droneHz: __xenDroneIsPilot(r.dronePreset) ? n.__xenRefucktorTargetHz : foundationHz,
      droneAudible:
        r.droneEnabled !== false && e.droneVolume > 0.003 && (!!n.__xenRefucktorVoice || !!n.gain),
      rflAudible:
        !!r.rootFollowLoopActive &&
        !!r.rootFollowLoopId &&
        Number(r.rootFollowLoopVolume ?? 0.5) > 0
    });
    const playedRow = __XenBassGrid.projectPlayedRow(bassRows, playedBass, foundationHz);
    const gc = __xenGridGrads(t);
    if (gc.bassKey !== vr || !gc.bassLine) {
      const bl = t.createLinearGradient(vr * 0.74, 0, vr, 0);
      bl.addColorStop(0, "rgba(151,74,103,0)");
      bl.addColorStop(0.44, "rgba(151,74,103,.075)");
      bl.addColorStop(1, "rgba(151,74,103,.27)");
      const bm = t.createLinearGradient(vr * 0.74, 0, vr, 0);
      bm.addColorStop(0, "rgba(130,120,127,0)");
      bm.addColorStop(1, "rgba(130,120,127,.075)");
      const bp = t.createLinearGradient(vr * 0.74, 0, vr, 0);
      bp.addColorStop(0, "rgba(183,70,119,0)");
      bp.addColorStop(0.44, "rgba(183,70,119,.17)");
      bp.addColorStop(1, "rgba(183,70,119,.62)");
      gc.bassKey = vr;
      gc.bassLine = bl;
      gc.bassMutedLine = bm;
      gc.bassPlayedLine = bp;
    }
    const bassLine = gc.bassLine,
      bassMutedLine = gc.bassMutedLine,
      bassPlayedLine = gc.bassPlayedLine;
    const canOff =
      typeof document !== "undefined" &&
      typeof document.createElement === "function" &&
      t.canvas &&
      t.canvas.width > 0 &&
      t.canvas.height > 0;
    if (canOff) {
      const pw = t.canvas.width,
        ph = t.canvas.height;
      let bH1 = 2166136261,
        bH2 = 5381,
        bCnt = 0;
      for (let i = 0; i < bassRows.length; i += 1) {
        const row = bassRows[i],
          by = Zs(row.freq);
        if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
        const qy = Math.round(by * 4),
          m = row.muted ? 1 : 0;
        bH1 = Math.imul(bH1 ^ ((qy << 1) | m), 16777619);
        bH2 = ((bH2 << 5) + bH2 + qy + m * 97) | 0;
        bCnt += 1;
      }
      let bc = __xenBassStaticCache.get(t);
      if (!bc) {
        const cv = document.createElement("canvas");
        bc = { cv, ctx: cv.getContext("2d"), pw: 0, ph: 0, cnt: -1, h1: 0, h2: 0 };
        __xenBassStaticCache.set(t, bc);
      }
      if (
        (bc.pw !== pw || bc.ph !== ph || bc.cnt !== bCnt || bc.h1 !== bH1 || bc.h2 !== bH2) &&
        bc.ctx
      ) {
        if (bc.cv.width !== pw || bc.cv.height !== ph) {
          bc.cv.width = pw;
          bc.cv.height = ph;
        }
        const bctx = bc.ctx;
        bctx.save();
        bctx.setTransform(pw / vr, 0, 0, ph / ir, 0, 0);
        bctx.clearRect(0, 0, vr, ir);
        bctx.lineWidth = 1.35;
        const bl = bctx.createLinearGradient(vr * 0.74, 0, vr, 0);
        bl.addColorStop(0, "rgba(151,74,103,0)");
        bl.addColorStop(0.44, "rgba(151,74,103,.075)");
        bl.addColorStop(1, "rgba(151,74,103,.27)");
        const bm = bctx.createLinearGradient(vr * 0.74, 0, vr, 0);
        bm.addColorStop(0, "rgba(130,120,127,0)");
        bm.addColorStop(1, "rgba(130,120,127,.075)");
        let hasNorm = false,
          hasMut = false;
        bctx.beginPath();
        for (const row of bassRows) {
          if (row.muted) continue;
          const by = Zs(row.freq);
          if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
          hasNorm = true;
          bctx.moveTo(vr * 0.74, by);
          bctx.lineTo(vr, by);
        }
        if (hasNorm) {
          bctx.strokeStyle = bl;
          bctx.stroke();
        }
        bctx.beginPath();
        for (const row of bassRows) {
          if (!row.muted) continue;
          const by = Zs(row.freq);
          if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
          hasMut = true;
          bctx.moveTo(vr * 0.74, by);
          bctx.lineTo(vr, by);
        }
        if (hasMut) {
          bctx.strokeStyle = bm;
          bctx.stroke();
        }
        if (hasNorm) {
          bctx.beginPath();
          for (const row of bassRows) {
            if (row.muted) continue;
            const by = Zs(row.freq);
            if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
            bctx.moveTo(vr - 15, by);
            bctx.lineTo(vr, by - 5.5);
            bctx.lineTo(vr, by + 5.5);
            bctx.closePath();
          }
          bctx.fillStyle = "rgba(96,44,122,.82)";
          bctx.fill();
        }
        if (hasMut) {
          bctx.beginPath();
          for (const row of bassRows) {
            if (!row.muted) continue;
            const by = Zs(row.freq);
            if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
            bctx.moveTo(vr - 15, by);
            bctx.lineTo(vr, by - 5.5);
            bctx.lineTo(vr, by + 5.5);
            bctx.closePath();
          }
          bctx.fillStyle = "rgba(112,105,114,.65)";
          bctx.fill();
        }
        bctx.restore();
        bc.pw = pw;
        bc.ph = ph;
        bc.cnt = bCnt;
        bc.h1 = bH1;
        bc.h2 = bH2;
      }
      t.save();
      t.setTransform(1, 0, 0, 1, 0, 0);
      t.drawImage(bc.cv, 0, 0);
      t.restore();
      if (playedRow && !playedRow.muted && playedBass !== null && playedBass.strength > 0) {
        const by = Zs(playedRow.freq);
        if (Number.isFinite(by) && by >= 6 && by <= ir - 6) {
          t.save();
          t.lineWidth = 1.35;
          t.globalAlpha = playedBass.strength;
          t.strokeStyle = bassPlayedLine;
          t.beginPath();
          t.moveTo(vr * 0.74, by);
          t.lineTo(vr, by);
          t.stroke();
          t.beginPath();
          t.moveTo(vr - 15, by);
          t.lineTo(vr, by - 5.5);
          t.lineTo(vr, by + 5.5);
          t.closePath();
          t.fillStyle = `rgba(183,70,119,${0.74 + 0.24 * playedBass.strength})`;
          t.fill();
          t.restore();
        }
      }
    } else {
      t.save();
      t.lineWidth = 1.35;
      for (const row of bassRows) {
        const by = Zs(row.freq);
        if (!Number.isFinite(by) || by < 6 || by > ir - 6) continue;
        // Compare the snapped ROOT degree, never a sequenced Bass Pattern note.
        const isPlayedBass =
          !row.muted && playedRow === row && playedBass !== null && playedBass.strength > 0;
        t.globalAlpha = isPlayedBass ? playedBass.strength : 1;
        t.strokeStyle = isPlayedBass ? bassPlayedLine : row.muted ? bassMutedLine : bassLine;
        t.beginPath();
        t.moveTo(vr * 0.74, by);
        t.lineTo(vr, by);
        t.stroke();
        t.beginPath();
        t.moveTo(vr - 15, by);
        t.lineTo(vr, by - 5.5);
        t.lineTo(vr, by + 5.5);
        t.closePath();
        // Dark aubergine at rest; saturated plum when one Bass/Drone/RFL grid user is active.
        t.fillStyle = row.muted
          ? "rgba(112,105,114,.65)"
          : isPlayedBass
            ? `rgba(183,70,119,${0.74 + 0.24 * playedBass.strength})`
            : "rgba(96,44,122,.82)";
        t.fill();
        t.globalAlpha = 1;
      }
      t.restore();
    }
  }
} /* LIVE-CANVAS: the Live Room canvas is drawn in a fixed logical space (vr × ir = 1100 × 580). Its BACKING STORE follows what the screen shows: CSS size × device pixel ratio,
   never above the logical size. At DPR 1 and a canvas shown 908 px wide that is a third fewer pixels to fill, stroke and composite, and the lines are drawn at the size they
   are shown instead of being scaled down by CSS; at DPR 2 it stays 1100 × 580 (the cost of before). All drawing keeps its logical coordinates (one setTransform per frame);
   pointer maths uses the element's rect, so nothing else changes. Resized only when the layout, zoom or pixel ratio changes (never per frame). Audio is not touched. */
/* AUDIT-1117: ONE window resize listener for all canvases (a counter); a per-canvas listener was never removed and, through its ResizeObserver,
   kept every replaced Live Room canvas and its backing store alive (one per room change). The ResizeObserver dies with its canvas (WeakMap). */
const __xenLiveCanvasFit = (() => {
  const st = new WeakMap();
  let resized = 0;
  try {
    window.addEventListener("resize", () => {
      resized++;
    });
  } catch {}
  function init(c) {
    const rec = { dirty: true, resized };
    try {
      if (c instanceof Element && typeof ResizeObserver === "function") {
        const ro = new ResizeObserver(() => {
          rec.dirty = true;
        });
        ro.observe(c);
        rec.ro = ro;
      }
    } catch {}
    return rec;
  }
  function fit(c, ctx) {
    let rec = st.get(c);
    if (!rec) {
      rec = init(c);
      st.set(c, rec);
    }
    if (rec.resized !== resized) {
      rec.resized = resized;
      rec.dirty = true;
    }
    if (rec.dirty) {
      rec.dirty = false;
      const r = c.getBoundingClientRect(),
        dpr = window.devicePixelRatio || 1,
        s = Math.max(0.5, Math.min(1, (r.width * dpr) / vr)),
        w = Math.max(1, Math.round(vr * s)),
        h =
          Math.abs(r.height / Math.max(1, r.width) - ir / vr) < 0.01 || !(r.height > 0)
            ? Math.max(1, Math.round((w * ir) / vr))
            : Math.max(1, Math.round(ir * Math.max(0.5, Math.min(2, (r.height * dpr) / ir))));
      /* UI-LIQUID-01: stretched playfield (CSS height) keeps a sharp backing store in y */ if (
        r.width > 0 &&
        (c.width !== w || c.height !== h)
      ) {
        c.width = w;
        c.height = h;
      }
    }
    ctx.setTransform(c.width / vr, 0, 0, c.height / ir, 0, 0);
  }
  return { fit };
})();
function W2e(e) {
  const {
    audioCtx: t,
    osc: n,
    filter: r,
    gain: a,
    nexusRefs: o,
    nexusParamsRef: i,
    applyRealtimeDroneOvertones: s,
    nexusCanvasRef: l,
    myceliumDroneModRef: c,
    myzelEnabled: d,
    myzelLayerModRef: p,
    myzelGateRef: f,
    room3BodyEnabled: b,
    room3TimbreStateRef: g,
    droneVolume: y,
    resonanceFieldStepClockRef: x,
    installationSharedFieldActive: A,
    topologyRefs: M,
    installationFieldConfigRef: v,
    performanceCrisisRuntimePolicy: w,
    audioCtxRef: R,
    playNexusAgentTone: k,
    gridTempoBpm: I,
    quantizeGrid: E,
    particleQuantizeReferenceBars: F,
    quantizeAnchorRef: L,
    waveCollisionQueueRef: B,
    focusCursorRef: O,
    getVisibleGridLines: T,
    activeGridLineFreqRef: _,
    activeGridLineSinceRef: G,
    previousGridLineFreqRef: j,
    previousGridLineAtRef: N,
    keyboardWindowOffsetRef: W
  } = e;
  (o.current.agents.length === 0 &&
    (o.current.agents = fc.map((J, Z) => ({
      x: vr * (0.1 + Math.random() * 0.8),
      y: ir * (0.1 + Math.random() * 0.8),
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
      ratio: J.ratio,
      label: J.label,
      phase: Math.random() * Math.PI * 2,
      lastHit: i.current.agentEnabled[Z] ? 0 : Number.POSITIVE_INFINITY,
      lastHitAudioTimeSec: void 0,
      lastHitGain: 1,
      lastHitX: vr * 0.5,
      lastHitY: ir * 0.5,
      history: []
    }))),
    s());
  let V = 0,
    U = 0,
    startedAt = performance.now(),
    H = null,
    q = null,
    K = null,
    cachedCv = null,
    cachedCtx = null;
  const Y = () => {
    const J = performance.now();
    U = (J - startedAt) / 1000;
    if (typeof __flushResonancePointerMotion === "function") __flushResonancePointerMotion(o);
    const Z = l.current;
    if (!Z) return;
    if (Z !== cachedCv) {
      cachedCv = Z;
      cachedCtx =
        Z.getContext("2d", { alpha: false, desynchronized: true }) ||
        Z.getContext("2d", { alpha: false }) ||
        Z.getContext("2d");
    }
    const te = cachedCtx;
    if (!te) return;
    __xenLiveCanvasFit.fit(Z, te);
    const X = o.current,
      Q = __xenLiveGridParams(i.current);
    H === null
      ? (H = {
          ctx: t,
          state: X,
          params: Q,
          t: U,
          osc: n,
          filter: r,
          gain: a,
          myceliumDroneModRef: c,
          myzelEnabled: d,
          myzelLayerModRef: p,
          myzelGateRef: f,
          room3BodyEnabled: b,
          room3TimbreStateRef: g,
          droneVolume: y
        })
      : ((H.state = X), (H.params = Q), (H.t = U));
    const ne = k2e(H);
    __xenEchoSyncFeedback(X, Q, t.currentTime);
    (C2e(te, X, U),
      q === null
        ? (q = {
            ctx: te,
            state: X,
            params: Q,
            frameNowMs: J,
            t: U,
            targetFreq: ne,
            fieldClockState: x.current,
            installationSharedFieldActive: A,
            topologyRefs: M,
            installationFieldConfigRef: v,
            performanceCrisisRuntimePolicy: w,
            audioCtx: t,
            audioCtxRef: R,
            playNexusAgentTone: k,
            gridTempoBpm: I,
            quantizeGrid: E,
            particleQuantizeReferenceBars: F,
            quantizeAnchorRef: L,
            waveCollisionQueueRef: B
          })
        : ((q.ctx = te),
          (q.state = X),
          (q.params = Q),
          (q.frameNowMs = J),
          (q.t = U),
          (q.targetFreq = ne),
          (q.fieldClockState = x.current)),
      H2e(q),
      K === null
        ? (K = {
            ctx: te,
            state: X,
            params: Q,
            t: U,
            focusCursorRef: O,
            getVisibleGridLines: T,
            activeGridLineFreqRef: _,
            activeGridLineSinceRef: G,
            previousGridLineFreqRef: j,
            previousGridLineAtRef: N,
            keyboardWindowOffsetRef: W,
            droneVolume: y
          })
        : ((K.ctx = te), (K.state = X), (K.params = Q), (K.t = U), (K.droneVolume = y)),
      V2e(K),
      (V = requestAnimationFrame(Y)));
  };
  return (Y(), { stop: () => cancelAnimationFrame(V) });
}
function q2e(e) {
  const { room: t, nexusActive: n, audioCtx: r, getLiveMasterBus: a, nexusRefs: o } = e;
  P.useEffect(() => {
    if (t !== "RESONANCE" || !n || !r) return;
    Hb("mainloop-enter", o);
    const i = R2e({ ctx: r, getLiveMasterBus: a, nexusRefs: o });
    (Hb("mainloop-primary-ready", o),
      Object.keys(o.current.jiOscs).length === 0 && Hb("mainloop-canonical-ji-filter-layer", o),
      i.ensureJiLayer(),
      e.ensureDroneGraphRouting?.(r),
      Hb("mainloop-ready", o));
    const s = W2e({ ...e, audioCtx: r, osc: i.osc, filter: i.filter, gain: i.gain });
    return () => {
      (Hb("mainloop-cleanup", o), s.stop(), __xenRefucktorDispose(o.current), i.dispose());
    };
  }, [t, n, r]);
} /* DM2: one session-owned compact kit/voice EQ bank; no new storage key, DSP or EQ graph. */
