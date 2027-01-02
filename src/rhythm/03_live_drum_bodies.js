/**
 * Live Room — Procedural Drum Body Voices & Kit Articulation
 *
 * Part of js-010-main-bundle. Synthesizes acoustic/electronic drum body hits,
 * kit character shaping, accent dynamics, and velocity-mapped transient voices.
 */

/* F3.56.27: finite PCM bodies share the original recipes, noise and audio bus.
 * Preparation is serial and deferred; a cache miss always sounds via the original synth.
 * Hi-hat output envelopes stay live so choke remains the original AudioParam operation. */
const /** @type {WeakMap<BaseAudioContext, WeakMap<GainNode, import('../ts/live/drumBodies').LiveDrumMachine>>} */ __drumLiveMachines = new WeakMap();
/** The machine whose bus was asked for last; null = the drums have not been set up yet.
 * @type {import('../ts/live/drumBodies').LiveDrumMachine | null} */
let __f53ActiveLiveDrumMachine = null;
if (typeof window !== "undefined")
  window.addEventListener("xensonar:melodic-sample-library-updated", (/** @type {any} */ ev) => {
    const machine = __f53ActiveLiveDrumMachine;
    if (!machine) return;
    machine.invalidateSample(ev?.detail?.sampleId);
    const grid = __mlSharedDrumMachine.liveEdit?.grid || __mlSharedDrumMachine.snapshot?.exported;
    void machine.prepareSamples(grid).catch(() => {});
  });
const /** @type {Map<object, import('../ts/live/drumBodies').BodyJob>} */ __drumBodyQueue = new Map();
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
    const [ticket, job] = /** @type {[object, import('../ts/live/drumBodies').BodyJob]} */ (__drumBodyQueue.entries().next().value);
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
/** The drums of one bus; an offline render gets the synth without the store.
 * @param {BaseAudioContext} ctx @param {import('../ts/live/drumBodies').DrumBus} bus @returns {import('../ts/live/drumBodies').DrumMachine} */
function D9(ctx, bus) {
  if (typeof (/** @type {OfflineAudioContext} */ (ctx).startRendering) === "function") return __drumLegacySynth(ctx, bus);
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
    /** Oldest use first. @type {Map<string, import('../ts/live/drumBodies').PreparedBody>} */ cache = new Map(),
    /** @type {Set<string>} */ pending = new Set(),
    /** @type {Set<string>} */ failed = new Set();
  const diagnostics = {
    hits: 0,
    misses: 0,
    compiled: 0,
    compileErrors: 0,
    activeVoices: 0,
    peakVoices: 0,
    cacheBytes: 0
  };
  let /** Collects the nodes the cold synth makes for one hit. @type {AudioNode[] | null} */ group = null,
    /** @type {import('../ts/live/drumBodies').OpenHat | null} */ openHat = null;
  // Only cold voices use the factory facade; warm voices create at most three nodes.
  const facade = /** @type {any} */ ({ sampleRate: ctx.sampleRate });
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
  /** Unhooks the nodes of a hit when its last source has ended.
   * @param {AudioNode[]} nodes @param {import('../ts/live/drumBodies').OpenHat} voice */
  const retire = (nodes, voice) => {
    diagnostics.activeVoices++;
    diagnostics.peakVoices = Math.max(diagnostics.peakVoices, diagnostics.activeVoices);
    const sources = /** @type {AudioScheduledSourceNode[]} */ (nodes.filter(
      (/** @type {any} */ node) => typeof node.start === "function" && typeof node.stop === "function"
    ));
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
  /** Has the body of a hit rendered for the next time.
   * @param {string} key @param {string} voice @param {number} level @param {string} kit @param {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} style */
  const queue = (key, voice, level, kit, style) => {
    if (pending.has(key) || failed.has(key) || typeof OfflineAudioContext !== "function") return;
    const recipe = PIe({ voice, level, kit, style });
    if (!recipe) return;
    const ticket = {};
    pending.add(key);
    const /** @type {import('../ts/live/drumBodies').BodyJob} */ job = {
      ctx,
      fail: () => {
        pending.delete(key);
        failed.add(key);
        diagnostics.compileErrors++;
        if (failed.size > 128) failed.delete(/** @type {string} */ (failed.values().next().value));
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
          const oldest = /** @type {string} */ (cache.keys().next().value);
          diagnostics.cacheBytes -= /** @type {import('../ts/live/drumBodies').PreparedBody} */ (cache.get(oldest)).buffer.length * 4;
          __XenLiveVoiceHost.drums(ctx, bus)?.drop(/** @type {import('../ts/live/drumBodies').PreparedBody} */ (cache.get(oldest)).buffer);
          cache.delete(oldest);
        }
      }
    };
    // Discard only obsolete preparation requests, never an audible event.
    if (__drumBodyQueue.size >= 64) {
      const first = /** @type {object} */ (__drumBodyQueue.keys().next().value);
      /** @type {import('../ts/live/drumBodies').BodyJob & Required<Pick<import('../ts/live/drumBodies').BodyJob, 'cancel'>>} */ (__drumBodyQueue.get(first)).cancel();
      __drumBodyQueue.delete(first);
    }
    job.cancel = () => pending.delete(key);
    __drumBodyQueue.set(ticket, job);
    __drumPumpBodies();
  };
  /** @type {import('../ts/live/drumBodies').DrumMachine['trigger']} */
  const trigger = (voice, time, level, kit, inputStyle, eqRef) => {
    if (!["kick", "snare", "hat_closed", "hat_open", "clap", "perc"].includes(voice)) return;
    const style = tO(inputStyle),
      value = clampNum(level, 0, 1.5);
    if (value <= 1e-4 || !Number.isFinite(time)) return;
    if (voice === "kick" && typeof __XenBassDuck !== "undefined")
      __XenBassDuck.trigger(ctx, time, value);
    const key = CIe(voice, kit, value, style),
      entry = cache.get(key);
    let /** @type {GainNode | undefined} */ output,
      /** @type {AudioNode[]} */ nodes = [],
      /** @type {import('../ts/live/drumBodies').OpenHat} */ hat = { gain: null, cached: !!entry },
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
          // cast: `chokeOpen` is only true when a hat is open
          const chokeOpen = choke && voice === "hat_closed" && openHat;
          if (chokeOpen && /** @type {import('../ts/live/drumBodies').OpenHat} */ (openHat).gain) {
            /** @type {GainNode} */ (/** @type {import('../ts/live/drumBodies').OpenHat} */ (openHat).gain).gain.cancelScheduledValues(time);
            /** @type {GainNode} */ (/** @type {import('../ts/live/drumBodies').OpenHat} */ (openHat).gain).gain.setTargetAtTime(1e-4, time, 0.01);
          } else if (chokeOpen && /** @type {import('../ts/live/drumBodies').OpenHat} */ (openHat).host && /** @type {import('../ts/live/drumBodies').OpenHat} */ (openHat).host !== host) /** @type {import('../ts/live/voiceHost').DrumHost} */ (/** @type {import('../ts/live/drumBodies').OpenHat} */ (openHat).host).choke(time);
          const echoTap = bus.__xenDrumMix?.echoTapFor?.(voice);
          const eo = echoTap ? host.output("echo", echoTap) : -1;
          const hallAmt = eqRef && /** @type {number} */ (eqRef.hall) > 0.001 ? Math.min(1, /** @type {number} */ (eqRef.hall)) : 0,
            hallIn = hallAmt ? bus.__xenDrumMix?.hallTap?.() : null;
          const ho = hallIn ? host.output("hall", hallIn) : -1;
          const /** @type {import('../ts/live/voiceHost').DrumHit} */ hit = {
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
            ck: !!(chokeOpen && /** @type {import('../ts/live/drumBodies').OpenHat} */ (openHat).host === host),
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
      const hallAmt = eqRef && /** @type {number} */ (eqRef.hall) > 0.001 ? Math.min(1, /** @type {number} */ (eqRef.hall)) : 0;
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
  const /** @type {Map<string, AudioBuffer>} */ sampleBuffers = new Map(),
    /** @type {Map<string, Promise<AudioBuffer | null>>} */ sampleLoads = new Map(),
    /** Sounding recordings: a node, or in the worklet only the time it ends. @type {Set<AudioBufferSourceNode | { end: number }>} */ sampleVoices = new Set();
  let /** @type {Set<string>} */ wantedSampleIds = new Set();
  const sampleStats = {
    ready: 0,
    loads: 0,
    loadErrors: 0,
    misses: 0,
    dropped: 0,
    played: 0,
    active: 0
  };
  /** @type {import('../ts/live/drumBodies').LiveDrumMachine['prepareSamples']} */
  const prepareSamples = (grid) => {
    if (ctx.state === "closed") return Promise.resolve([]);
    const ids = [
      ...new Set(/** @type {string[]} */ (__f52SampleLanes.map((lane) => grid?.sampleSlots?.[lane]?.id).filter(Boolean)))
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
  /** @type {import('../ts/live/drumBodies').LiveDrumMachine['triggerSample']} */
  const triggerSample = (id, time, level, options = {}) => {
    const audio = sampleBuffers.get(id);
    if (!audio || ctx.state === "closed") {
      sampleStats.misses++;
      return false;
    }
    for (const v of /** @type {Set<any>} */ (sampleVoices))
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
          g = /** @type {import('../ts/live/voiceHost').CurvePoint[]} */ ([
            [0, at, 0],
            [1, at + when, peak]
          ]);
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
      nodes = /** @type {AudioNode[]} */ ([source, gain]);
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
  const /** @type {import('../ts/live/drumBodies').LiveDrumMachine} */ machine = {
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
    context = /** @type {any} */ (bridge.previewContext);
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
            __mlPreviewMarkerIndex(/** @type {number} */ (ratio), bars, seg, grid.segmentMarkers)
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
    impulsRasterEvery: RASTER_DEFAULTS.every,
    impulsRasterCycleDiv: RASTER_DEFAULTS.cycleDiv,
    impulsRasterClockMode: RASTER_DEFAULTS.clockMode,
    impulsRasterPattern: [...RASTER_DEFAULTS.pattern]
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
      impulsRasterEvery: readStepCount(e.rootFollowImpulsRasterEvery),
      impulsRasterCycleDiv: readStepCount(e.rootFollowImpulsRasterCycleDiv),
      impulsRasterClockMode: readRasterClockMode(e.rootFollowImpulsRasterClockMode),
      impulsRasterPattern: readRasterPattern(
        e.rootFollowImpulsRasterPattern,
        e.rootFollowImpulsRasterEvery,
        e.rootFollowImpulsRasterEvery
      )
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
  u2e = (/** @type {Record<string, import('../ts/live/liveState').OvertoneMix>} */ e) => ({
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
    // the volume above comes from here once more
    .../** @type {Partial<import('../ts/live/drumRack').RackParams>} */ (__f48RackParams),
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
  /** @returns {Xen.LiveParams} */
  d2e = (/** @type {Xen.LiveParams} */ e, /** @type {Partial<Xen.LiveParams>} */ t) => {
    const n = { ...e, ...t };
    n.particleVolume = Math.min(hF, Math.max(0, n.particleVolume));
    const r = synthPresetOf(particleSound(n.particlePreset));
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
function p2e(/** @type {Xen.Props<'updateNParams'>} */ e) {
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
function y2e(/** @type {Xen.Props<'nexusParamsRef'>} */ e) {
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
          b = clampNum(1 - f / 1.25, 0.2, 1);
        ((i.current = b), (c.particleVolume = d * b));
      } else ((i.current = 1), (c.particleVolume = d));
      s = requestAnimationFrame(l);
    };
    return ((s = requestAnimationFrame(l)), () => cancelAnimationFrame(s));
  }, [t, n, r]);
}
/** @param {Xen.Props<'nParamsUI' | 'nexusRefs' | 'nexusParamsRef'>} e */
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
      b.current = clampNum(0.12 + o.intensityGlobal * 0.68, 0, 1);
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
const Hb = (/** @type {string} */ e, /** @type {import('../ts/live/liveState').LiveGraphRef} */ t) => {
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
function M2e(/** @type {BaseAudioContext} */ e, /** @type {AudioNode} */ t, /** @type {import('../ts/live/liveState').LiveGraphRef} */ n) {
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
function w2e(/** @type {import('../ts/live/liveState').LiveGraphRef} */ e) {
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
/** @param {(AudioParam & { __xenPT?: import('../ts/live/droneWorkbench').ParamWrites }) | null | undefined} param @param {number} target @param {number} now @param {number} tc time constant */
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
function __xenEchoSyncFeedback(/** @type {Xen.LiveGraph} */ state, /** @type {Xen.LiveParams} */ params, /** @type {number} */ now) {
  const feedback = state?.delayFeedback?.gain;
  const delay = state?.delayNode?.delayTime;
  if (!feedback) return;
  const target = params?.echoOn ? clampNum(params.echoDecay ?? 0.6, 0, 0.96) : 0;
  if (delay) {
    const tempo = clampNum(params.echoTempo ?? 400, 30, 2900) / 1000;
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
/** The first drone voice and the echo of the room.
 * @param {{ ctx: AudioContext; getLiveMasterBus: (ctx: AudioContext, input: string) => AudioNode; nexusRefs: import('../ts/live/liveState').LiveGraphRef }} e */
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
const /** @type {WeakMap<CanvasRenderingContext2D, { cx: number; cy: number; w: number; h: number; r: CanvasGradient }>} */ __xenBgGradCache = new WeakMap(),
  /** The background at 160 × 88, kept until the cursor has moved four pixels.
   * @type {WeakMap<CanvasRenderingContext2D, { cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null; key: string }>} */ __xenBgCanvasCache = new WeakMap();
function C2e(/** @type {CanvasRenderingContext2D} */ e, /** @type {Xen.LiveGraph} */ t, /** @type {number} */ n) {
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
      const /** @type {CanvasRenderingContext2D} */ bctx = bc.ctx;
      bctx.setTransform(gw / vr, 0, 0, gh / ir, 0, 0);
      const /** @type {CanvasGradient} */ r = bctx.createRadialGradient(cx, cy, 0, vr / 2, ir / 2, vr);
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
function __xenDroneIsPilot(/** @type {string} */ p) {
  return p === "dark_sub" || p === "ethereal_halo";
}
function __xenDroneTargetHz(/** @type {Xen.LiveParams} */ params) {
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
/** @param {BaseAudioContext} ctx @param {AudioNode} destination @param {number} frequency @param {string} preset @returns {import('../ts/live/droneWorkbench').DroneVoice} */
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

/** @param {BaseAudioContext} ctx @returns {import('../ts/live/droneWorkbench').DroneEcho} */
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
/** @param {string} shape */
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
const /** @type {Map<number, Float32Array>} */ __xenRefucktorStepCurveCache = new Map();
/** @param {number} type 0…4, see below */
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
/** @param {AudioParam} param @param {number} type @param {number} at @param {number} duration */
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
/** @param {BaseAudioContext} ctx @param {GainNode} destination @returns {import('../ts/live/droneWorkbench').WorkbenchFx} */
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
/** @param {import('../ts/live/droneWorkbench').WorkbenchFx} fx */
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
/** Starts or changes the rhythm of the drone. */
function __xenRefucktorScheduleMute(/** @type {import('../ts/live/droneWorkbench').WorkbenchFx} */ fx, /** @type {Xen.LiveParams} */ params) {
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
function __xenRefucktorFillPattern(/** @type {import('../ts/live/droneWorkbench').WorkbenchFx} */ fx, /** @type {Xen.LiveParams} */ params) {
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
function __xenRefucktorSyncWorkbench(/** @type {import('../ts/live/droneWorkbench').WorkbenchFx} */ fx, /** @type {import('../ts/live/droneWorkbench').DroneVoice} */ voice, /** @type {Xen.LiveParams} */ params) {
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

/** @param {BaseAudioContext} ctx @param {AudioNode} destination @returns {import('../ts/live/droneWorkbench').DroneSubmix} */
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
function __xenRefucktorDispose(/** @type {Xen.LiveGraph} */ state) {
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
function __xenRefucktorStop(/** @type {Xen.LiveGraph} */ state) {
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
function __xenRefucktorSync(/** @type {Xen.SoundFrame} */ e) {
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
  const hz = /** @type {number} */ (n.__xenRefucktorTargetHz);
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
