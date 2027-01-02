/**
 * RFL live tempo warping, pattern/phrase sequencing, and sample playback helpers.
 * Sequential slice of js-010-main-bundle split from 03_rfl_transport_legacy.js.
 */
function Kye(e) {
  return (
    e.synthPatch?.compositionPresetId === "spectralforge-v2-supernote" ||
    e.synthPattern?.tuning === "floating-frequency" ||
    e.synthPattern?.repetitionModel === "frequency-ratio"
  );
}
function fM(/** @type {string} */ e) {
  switch (e) {
    case "body":
      return 0;
    case "ordered":
      return 1;
    case "residual":
      return 2;
    case "transient":
      return 3;
    default:
      return 4;
  }
}
function $ye(/** @type {import('../ts/live/rootFollowLoop').NoteTraffic | null} */ e, t) {
  if (!e) return { startOffsetSec: 0, peakScale: 1, minAttackSec: 0.003, minReleaseSec: 0.02 };
  const n = Math.max(1, e.onsetCount),
    r = Math.max(1, e.activeEventCount / 72),
    a = clampNum(1 / Math.sqrt(n * 0.62) / Math.sqrt(r * 0.22), 0.42, 1),
    o = Math.min(0.012, e.onsetIndex * 0.0017),
    i = e.layerId,
    s = i === "transient" ? 0.011 : i === "residual" ? 0.018 : 0.024,
    l = i === "transient" ? 0.052 : i === "residual" ? 0.095 : 0.135;
  return {
    startOffsetSec: Math.min(o, Math.max(0, t - 0.04)),
    peakScale: a,
    minAttackSec: s,
    minReleaseSec: l
  };
}
function Xye(/** @type {string} */ e) {
  return e === "tritave" ? 3 : 2;
}
function Yye(/** @type {import('../ts/live/rootFollowLoop').PlannedNote[]} */ e) {
  if (!e.length) return;
  const t = new Map();
  for (const n of e) {
    const r = Math.round(n.noteStart / 0.006),
      a = t.get(r) ?? [];
    (a.push(n), t.set(r, a));
  }
  for (const n of t.values())
    (n.sort(
      (r, a) =>
        fM(r.note.trackId) - fM(a.note.trackId) || (r.note.lineHz ?? 0) - (a.note.lineHz ?? 0)
    ),
      n.forEach((r, a) => {
        r.trafficProfile = {
          kind: "spectralforge-v2-supernote",
          onsetIndex: a,
          onsetCount: n.length,
          activeEventCount: e.length,
          layerId: r.note.trackId
        };
      }));
}
function Jye(/** @type {{ pattern: import('../ts/runtime/rflBankAndMaterialSelection').RflSynthPattern; [own: string]: any }} */ e) {
  const {
      entryConfig: t,
      pattern: n,
      beatDurationSec: r,
      loopDurationSec: a,
      transportAnchor: o,
      nextSliceStart: i,
      horizon: s,
      sessionAnchorHz: l,
      ratio: c
    } = e,
    d = new Set(n.activeTrackIds),
    p = new Map(n.tracks.map((A) => [A.id, A])),
    f = Xye(n.repetitionModel),
    b = Math.max(0, Math.floor((i - o) / a)),
    g = Math.max(b, Math.floor((s - o) / a) + 1),
    y = Kye(t),
    x = /** @type {import('../ts/live/rootFollowLoop').PlannedNote[]} */ ([]);
  for (let A = b; A <= g; A += 1) {
    const M = o + A * a;
    for (const v of n.notes) {
      const w = p.get(v.trackId);
      if (!w || w.enabled === !1 || !d.has(w.id) || v.velocity <= 0 || w.volume <= 0 || v.gate <= 0)
        continue;
      const R = M + Math.max(0, v.startBeat) * r,
        k = Math.max(0.04, Math.max(0.0625, v.durationBeats) * r * clampNum(v.gate ?? 1, 0.05, 2)),
        I = R + k,
        E = v.instrumentPresetOverride ?? w.instrumentPreset ?? null,
        F = XT({ renderSourceKind: v.renderSourceKind, noteClass: v.noteClass, presetId: E }),
        L = vV(F),
        B = L ? Math.max(R, i) : R,
        O = L ? Math.min(I, s) : I;
      if (L) {
        if (O <= B + 0.004) continue;
      } else if (R < i || R >= s) continue;
      const T = Math.max(
          20,
          Math.min(
            12e3,
            (v.lineHz ?? n.baseHz ?? l) *
              Math.pow(f, Number.isFinite(v.octaveOffset) ? v.octaveOffset : 0)
          )
        ),
        _ = Math.max(20, Math.min(12e3, T * c));
      x.push({
        note: v,
        track: w,
        noteStart: R,
        noteDuration: k,
        presetId: E,
        renderSourceKind: F,
        renderStart: B,
        renderEnd: O,
        noteBaseHz: T,
        targetFrequency: _,
        trafficProfile: null
      });
    }
  }
  return (
    x.sort(
      (A, M) =>
        A.noteStart - M.noteStart ||
        fM(A.note.trackId) - fM(M.note.trackId) ||
        (A.note.lineHz ?? 0) - (M.note.lineHz ?? 0)
    ),
    y && Yye(x),
    { events: x, spectralForgeV2SupernoteTraffic: y }
  );
}
function Zye(/** @type {import('../ts/live/rootFollowLoop').SynthNotePreset} */ e, /** @type {import('../ts/runtime/rflBankAndMaterialSelection').CarrierIntegralTimbre | null | undefined} */ t) {
  if (!t || !t.oscillators.length) return e;
  const n = 1 + clampNum(t.drive, 0, 1) * 0.28;
  return {
    ...e,
    oscillators: t.oscillators.map((r) => ({
      type: r.type,
      gain: clampNum(r.gain * n, 0.01, 0.48),
      freqMul: clampNum(r.freqMul, 0.125, 8),
      detune: clampNum(r.detune, -1200, 1200)
    })),
    filterType: t.filterType,
    filterFrequency: clampNum(t.filterFrequency, 160, 7200),
    filterQ: clampNum(t.filterQ, 0.1, 8),
    attackScale: clampNum(t.attackScale, 0.005, 0.6),
    releaseScale: clampNum(t.releaseScale, 0.04, 1.4),
    transientGain: clampNum(t.transientGain, 0, 0.45),
    panSpread: clampNum(t.panSpread, 0, 0.65)
  };
}
function eSe(e, t) {
  return `${e}@${Math.round(t * 1e3)}`;
}
function tSe(e) {
  const { ctx: t, presetId: n, allowSamplePreset: r = !0 } = e;
  if (r && typeof n == "string" && n.startsWith("sample:")) {
    const a = n.slice(7).trim();
    if (a) {
      const o = Ibe(t, a, e.sampleOwner);
      if (o) return o;
    }
  }
  return r && n?.startsWith("sample:") ? null : dL(n ?? void 0, new Map());
}
function nSe(/** @type {{ ctx: AudioContext; [own: string]: any }} */ e) {
  const {
      ctx: t,
      noteId: n,
      noteStart: r,
      noteDuration: a,
      velocity: o,
      trackVolume: i,
      presetId: s,
      noteClass: l = "standard",
      renderSourceKind: c = null,
      trafficProfile: d = null,
      carrierIntegralTimbre: p = null
    } = e,
    f = $ye(d, a),
    b = r + f.startOffsetSec,
    g = Math.max(0.04, a - f.startOffsetSec),
    y = XT({ renderSourceKind: c, noteClass: l, presetId: s }),
    x = vV(y),
    A = tSe({ ctx: t, presetId: s, allowSamplePreset: x, sampleOwner: e.sampleOwner });
  if (!A) return null;
  if (A.kind === "sample")
    return {
      kind: "sample",
      resolved: A,
      noteStart: b,
      noteDuration: g,
      resolvedRenderSourceKind: y,
      audioElasticEvent: x
    };
  const M = Zye(A.voice, p),
    v = Math.min(g * 0.8, Math.max(f.minAttackSec, g * (M.attackScale ?? 0.03))),
    w = Math.min(g * 0.8, Math.max(f.minReleaseSec, g * (M.releaseScale ?? 0.18))),
    R = Math.max(0.001, o * i * 0.42 * f.peakScale);
  return {
    kind: "oscillator",
    preset: M,
    voiceId: eSe(n, b),
    noteStart: b,
    noteDuration: g,
    attack: v,
    release: w,
    peak: R,
    resolvedRenderSourceKind: y,
    audioElasticEvent: x
  };
}

/* LIVE-TEMPO-01: the RFL synth pattern plans notes in its own constant-tempo time; during/after a Live Room tempo ramp the window is
   handed over in follower time and the notes come back in audio time (start, end, length follow the gliding beat). No ramp: unchanged. */
function __xenLiveTempoWarpEvents(/** @type {{ events: import('../ts/live/rootFollowLoop').PlannedNote[]; [own: string]: any }} */ F, /** @type {number} */ anchor, bpm) {
  const L = __XenLiveTempo;
  if (!L.mappedFor(bpm)) return F;
  for (const ev of F.events) {
    const s0 = ev.noteStart,
      s1 = s0 + ev.noteDuration;
    ev.noteStart = L.fromFollower(s0, anchor, bpm);
    ev.noteDuration = Math.max(0.001, L.fromFollower(s1, anchor, bpm) - ev.noteStart);
    ev.renderStart = L.fromFollower(ev.renderStart, anchor, bpm);
    ev.renderEnd = L.fromFollower(ev.renderEnd, anchor, bpm);
  }
  return F;
}
/** @returns {Promise<import('../ts/live/rootFollowLoop').RootFollowWindowResult>} */
async function renderRflSynth(/** @type {import('../ts/live/rootFollowLoop').RootFollowWindow} */ t) {
  const {
      ctx: r,
      entry: a,
      entryConfig: o,
      quantizeBpm: i,
      refs: s,
      dynamicRefs: l,
      transportAnchor: c
    } = t,
    d = o.synthPattern;
  if (!d || !s.gainRef.current)
    return { nextSliceStart: t.nextSliceStart, sessionAnchorHz: t.sessionAnchorHz, delayMs: 24 };
  const p = (60 / Math.max(40, i || 108)) * tV(t.rootFollowLoopTimeMode ?? "normal"),
    f = Math.max(0.25, Math.max(1, d.bars) * Math.max(1, d.beatsPerBar) * p),
    b = 0.12,
    g = 0.018,
    y = Math.max(r.currentTime + g, c);
  let x = Math.max(t.nextSliceStart, y);
  x < r.currentTime - 0.05 && (x = r.currentTime + g);
  const A = clampNum(__XenBassGrid.quantizeRFL(l.getCurrentRootHzRef.current()), 27.5, 3520);
  let M = t.sessionAnchorHz;
  (!Number.isFinite(M ?? NaN) || M === null) &&
    (M = Number.isFinite(a.rootHz ?? NaN)
      ? Math.max(1, Number(a.rootHz))
      : Math.max(1, d.baseHz || A));
  const v = clampNum(A / Math.max(1, M), 0.125, 8);
  (Bye({ now: r.currentTime, activeSynthVoices: s.activeSynthVoicesRef.current }),
    Dye({ now: r.currentTime, ratio: v, activeSynthVoices: s.activeSynthVoicesRef.current }),
    __xenRflNodalRetune(s, r.currentTime, v),
    __xenRflEntRetune(s, r.currentTime, v));
  const w = densityUnderLoad(t.audioPressureBias ?? 0),
    R = thinGranularSettings(Fw(l.granularSettingsRef.current, l.granulationModeRef.current), w),
    k = vG(R),
    I = R.preset === "flowing" || R.preset === "grainy" ? R.preset : l.granulationModeRef.current,
    E = r.currentTime + b,
    F = __xenLiveTempoWarpEvents(
      Jye({
        entryConfig: o,
        pattern: d,
        beatDurationSec: p,
        loopDurationSec: f,
        transportAnchor: c,
        nextSliceStart: __XenLiveTempo.toFollower(x, c, /** @type {number} */ (i)),
        horizon: __XenLiveTempo.toFollower(E, c, /** @type {number} */ (i)),
        sessionAnchorHz: M,
        ratio: v
      }),
      c,
      i
    ),
    L = thinDirectEvents({
      events: F.events,
      density: w,
      nowSec: r.currentTime,
      getEventTime: (V) => V.renderStart,
      getEventClass: (V) => `${V.renderSourceKind}:${V.track.id}`
    });
  d.nodalInstruments !== void 0 ||
  d.notes.some((V) => (V.instrumentPresetOverride ?? "").startsWith("nodal:")) ||
  d.tracks.some((V) => (V.instrumentPreset ?? "").startsWith("nodal:"))
    ? __xenRflNodalPrepare(r, s, d)
    : 0;
  __xenRflEntPrepare(r, s, d, v, p);
  for (const V of L)
    cSe({
      nodalInstruments: d.nodalInstruments ?? null,
      entrophonInstruments: d.entrophonInstruments ?? null,
      ctx: r,
      destination: s.gainRef.current,
      refs: s,
      noteId: V.note.id,
      noteStart: V.noteStart,
      noteDuration: V.noteDuration,
      baseFrequency: V.noteBaseHz,
      targetFrequency: V.targetFrequency,
      velocity: clampNum(V.note.velocity ?? 0.8, 0, 1),
      trackVolume: clampNum(V.track.volume ?? 0.8, 0, 1),
      trackPan: clampNum(V.note.panOverride ?? V.track.pan ?? 0, -1, 1),
      presetId: V.presetId,
      noteClass: V.note.noteClass,
      renderSourceKind: V.renderSourceKind,
      materialAnchorHz: V.note.anchorHz,
      sampleOffsetSec: V.note.sampleOffsetSec,
      samplePlaybackDurationSec: V.note.samplePlaybackDurationSec ?? V.note.sourceLoopDurationSec,
      localField: V.note.localField,
      compiledGainCurve: V.note.compiledGainCurve,
      compiledPitchSemitones: V.note.compiledPitchSemitones,
      materialPitchMode: V.note.materialPitchMode,
      fadeInSec: V.note.fadeInBeats * p,
      fadeOutSec: V.note.fadeOutBeats * p,
      renderStart: V.renderStart,
      renderEnd: V.renderEnd,
      granulationMode: I,
      granularQualityMode: R.qualityMode,
      granularTuning: k,
      trafficProfile: V.trafficProfile,
      carrierIntegralTimbre:
        V.note.carrierIntegralTimbre ?? o.synthPatch?.carrierIntegralTimbre ?? null
    });
  return { nextSliceStart: E, sessionAnchorHz: M, delayMs: 24 };
}
function cSe(/** @type {Xen.SoundRequest} */ e) {
  if (__xenRflNodalNote(e) || __xenRflEntNote(e)) return;
  /* RFL-ML-DIRECT-01: Nodal notes are synthesized, not granulated */ const {
      ctx: t,
      destination: n,
      refs: r,
      noteId: a,
      noteStart: o,
      noteDuration: i,
      baseFrequency: s,
      targetFrequency: l,
      velocity: c,
      trackVolume: d,
      trackPan: p,
      presetId: f,
      noteClass: b = "standard",
      renderSourceKind: g = null,
      materialAnchorHz: y = null,
      sampleOffsetSec: x = null,
      samplePlaybackDurationSec: A = null,
      localField: M = null,
      renderStart: v = null,
      renderEnd: w = null,
      granulationMode: R = "flowing",
      granularQualityMode: k = R === "grainy" ? "fragment" : "base",
      granularTuning: I = null,
      trafficProfile: E = null,
      carrierIntegralTimbre: F = null
    } = e,
    L = nSe({
      sampleOwner: r,
      ctx: t,
      noteId: a,
      noteStart: o,
      noteDuration: i,
      velocity: c,
      trackVolume: d,
      presetId: f,
      noteClass: b,
      renderSourceKind: g,
      trafficProfile: E,
      carrierIntegralTimbre: F
    });
  if (L) {
    if (L.kind === "sample") {
      vbe({
        ctx: t,
        destination: n,
        registerNode: E3(r),
        registerGrain: eW({ refs: r, getCleanupDelayMs: () => 2e3 }),
        sampleOwner: r,
        resolved: L.resolved,
        noteId: a,
        noteStart: L.noteStart,
        noteDuration: L.noteDuration,
        baseFrequency: s,
        targetFrequency: l,
        trackPan: p,
        peak: c * d,
        fadeInSec: e.fadeInSec,
        fadeOutSec: e.fadeOutSec,
        materialPitchMode: e.materialPitchMode,
        noteClass: b,
        materialAnchorHz: y,
        sampleOffsetSec: x,
        samplePlaybackDurationSec: A,
        localField: M,
        renderStart: v,
        renderEnd: w,
        granulationMode: R,
        granularQualityMode: k,
        granularTuning: I
      });
      return;
    }
    Oye({
      ctx: t,
      destination: n,
      registerNode: E3(r),
      activeSynthVoices: r.activeSynthVoicesRef.current,
      compiledGainCurve: e.compiledGainCurve,
      compiledPitchSemitones: e.compiledPitchSemitones,
      voiceId: L.voiceId,
      preset: L.preset,
      noteStart: L.noteStart,
      noteDuration: L.noteDuration,
      baseFrequency: s,
      targetFrequency: l,
      peak: L.peak,
      attack: Math.max(/** @type {number} */ (L.attack), Math.min(i * 0.8, e.fadeInSec ?? 0)),
      release: Math.max(/** @type {number} */ (L.release), Math.min(i * 0.8, e.fadeOutSec ?? 0)),
      trackPan: p,
      localField: M
    });
  }
}
/* ============================================================================
 * Root-Follow loop: one scheduler per open gate
 * ========================================================================== */

const rflRaster = __XenTs_rootFollowRaster;
/** Tells the session auditions when the loop starts to sound and when it fails. */
const rflLoopListeners = new Set();
function notifyRflLoop(event) {
  for (const listener of rflLoopListeners)
    try {
      listener(event);
    } catch (error) {
      console.warn("[root-follow-preview]", error);
    }
}

async function loadRflBuffer(/** @type {AudioContext} */ ctx, /** @type {import('../ts/live/rootFollowLoop').RootFollowRefs} */ refs, /** @type {Xen.MaterialEntry} */ entry, /** @type {() => boolean} */ isCurrent) {
  const cache = refs.cacheRef.current;
  const cached = cache.get(entry.id);
  if (cached) {
    // The cache drops its oldest entry first.
    cache.delete(entry.id);
    cache.set(entry.id, cached);
    return cached;
  }
  const blob = __materialAudioBlob(entry, "root-follow-decode");
  if (!isCurrent() || ctx.state === "closed") return null;
  const buffer = await /** @type {any} */ (globalThis.__XenAudioDecode).decode(blob, {
    ctx,
    name: entry.name || "",
    type: blob.type || ""
  });
  if (!isCurrent() || /** @type {string} */ (ctx.state) === "closed") return null;
  __xenBoundAudioBufferCache(cache, entry.id, buffer);
  return buffer;
}

/** The bus of one run. `deferFade`: silent until the first window is planned (__f49ArmRFLBoundaryAttack), then a short fade. */
function openRflBus(
  /** @type {BaseAudioContext} */ ctx,
  { volume, deferFade, getRhythmBus, ensureMyzelPostFxRouter, getForgeSend }
) {
  const bus = /** @type {import('../ts/live/rootFollowLoop').RootFollowBus} */ (ctx.createGain());
  const target = Math.max(0, volume);
  if (deferFade) {
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.__f49BoundaryPending = true;
  } else {
    bus.gain.setValueAtTime(1e-4, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(target, ctx.currentTime + 0.075);
  }
  bus.__f49VolumeTarget = target;
  const dcGuard = ctx.createBiquadFilter();
  dcGuard.type = "highpass";
  dcGuard.frequency.value = 3;
  dcGuard.Q.value = 0.5;
  bus.__f49DCGuard = dcGuard;
  bus.connect(dcGuard);
  const rhythmBus = getRhythmBus(ctx);
  dcGuard.connect(__XenPan.route(ctx, "rootFollow", rhythmBus));
  ensureMyzelPostFxRouter(ctx);
  const forgeSend = getForgeSend();
  // PAN-BAL-02: the forge send taps the single RFL chain.
  if (forgeSend) __XenPan.tap(ctx, "rootFollow", rhythmBus, dcGuard, forgeSend);
  return bus;
}

/** Plays the selected Root-Follow loop while the ball is on the playfield or a preview runs. */
function useRootFollowLoop({
  audioCtx: ctx,
  nexusActive,
  rootFollowLoopActive,
  selectedRootFollowLoop: entry,
  selectedRootFollowLoopConfig: config,
  quantizeBpm,
  rootFollowLoopTimeMode: timeMode,
  rootFollowLoopVolume: volume,
  rootFollowLoopGranulationMode: granulationMode,
  rootFollowGranularSettings: granularSettings,
  rootFollowImpulsRasterEvery: counterDiv,
  rootFollowImpulsRasterCycleDiv: cycleDiv,
  rootFollowImpulsRasterClockMode: clockMode,
  rootFollowImpulsRasterPattern: pattern,
  rootFollowImpulsRasterMuted: rasterMuted = false,
  refs: sharedRefs,
  getRhythmBus,
  rootFollowPreviewActive: previewActive,
  rootFollowPlayfieldInside: playfieldInside,
  ensureMyzelPostFxRouter,
  getForgeSend,
  getCurrentRootHz,
  getAudioPressureBias
}) {
  /* LIVE-TEMPO-01: the loop keeps the tempo it started with while a ramp runs and when it lands (the map warps it); a jump restarts it */
  const bpm = __XenLiveTempo.followKey(quantizeBpm);
  const gateOpen = previewActive || playfieldInside;
  // Read by the running loop; a change here does not restart it.
  const live = P.useRef(/** @type {import('../ts/live/rootFollowLoop').RootFollowLive} */ (/** @type {any} */ (null)));
  live.current ??= {
    volumeRef: { current: volume },
    getCurrentRootHzRef: { current: getCurrentRootHz },
    granulationModeRef: { current: granulationMode },
    granularSettingsRef: { current: granularSettings }
  };
  const host = P.useRef(null);
  P.useEffect(() => {
    live.current.volumeRef.current = volume;
    live.current.getCurrentRootHzRef.current = getCurrentRootHz;
    live.current.granulationModeRef.current = granulationMode;
    live.current.granularSettingsRef.current = granularSettings;
    host.current = {
      getRhythmBus,
      ensureMyzelPostFxRouter,
      getForgeSend,
      // Only playfield entry defers the fade; a preview fades in at once.
      deferFade: playfieldInside && !previewActive
    };
  });
  P.useEffect(() => {
    if (ctx) __f49SetRFLVolume(sharedRefs, ctx, volume);
  }, [ctx, volume]);

  P.useEffect(() => {
    if (!ctx || !nexusActive || !rootFollowLoopActive || !gateOpen || !entry) return;
    // One object per run: the resident worklet and the settings cache keep their state under it.
    const /** @type {import('../ts/live/rootFollowLoop').RootFollowRefs} */ refs = {
      cacheRef: sharedRefs.cacheRef,
      gainRef: sharedRefs.gainRef,
      tokenRef: sharedRefs.tokenRef,
      timerRef: sharedRefs.timerRef,
      activeNodesRef: sharedRefs.activeNodesRef,
      activeSynthVoicesRef: sharedRefs.activeSynthVoicesRef
    };
    const token = ++refs.tokenRef.current;
    let stopped = false;
    const isCurrent = () => !stopped && refs.tokenRef.current === token;
    const synth =
      config?.sourceKind === "synth" && config.renderMode === "direct" ? config.synthPattern : null;
    const raster = __f442RFLRasterPolicy(
      { every: counterDiv, cycleDiv, counterDiv, clockMode, pattern },
      rasterMuted
    );
    const continuous = rflRaster.isContinuous(raster);
    const pressureHold = { holdUntilSec: 0, heldPressure: 0 };
    /** @type {{ value: any, lastAcceptedTimeSec: any }} */
    const rootHold = { value: null, lastAcceptedTimeSec: null };
    /** @type {{ transportAnchor: any, nextSliceStart: any }} set by phaseRfl before the first window */
    const timeline = { transportAnchor: null, nextSliceStart: null };
    let /** @type {number | null} */ sessionAnchorHz = null,
      /** @type {number | null} */ materialSmoothedRootHz = null,
      started = false,
      samplesReady = null,
      residentPrepared = false;

    // Only once per run: a second stop would cut the fade of the first.
    const stop = () => {
      if (stopped) return;
      stopped = true;
      __XenRflLivePhase.clear(token);
      __f49StopRFL(refs);
    };
    const fail = (error) => {
      if (!isCurrent()) return;
      console.error("[xensonar][root-follow-loop]", error);
      stop();
      notifyRflLoop({
        stage: "failed",
        loopId: entry.id,
        message: error instanceof Error ? error.message : String(error)
      });
    };
    const lookAgain = (/** @type {number} */ delayMs) => {
      refs.timerRef.current = window.setTimeout(() => tick().catch(fail), delayMs);
    };
    const loadSource = async () => {
      if (synth) return (samplesReady ??= $V(ctx, config, refs));
      // Looked up on every tick, because the bounded cache may have dropped the buffer.
      const buffer = await loadRflBuffer(ctx, refs, entry, isCurrent);
      if (!buffer || residentPrepared) return;
      residentPrepared = true;
      Eye({ ctx, entry, refs, dynamicRefs: live.current, impulseRasterActive: !continuous });
    };

    const tick = async () => {
      await loadSource();
      if (!isCurrent()) return;
      if (rflRaster.isSilent(raster)) return stop();
      if (!refs.gainRef.current)
        refs.gainRef.current = openRflBus(ctx, {
          ...host.current,
          volume: live.current.volumeRef.current
        });

      __XenAttackLanes.phaseRfl(timeline, ctx.currentTime, nV(bpm), bpm);
      const anchorSec = timeline.transportAnchor;
      const settings = __f442RFLBaseSettings(
        refs,
        live.current.granularSettingsRef.current,
        live.current.granulationModeRef.current
      );
      const startSec = (timeline.nextSliceStart = rflRaster.nextRenderStart({
        plannedSec: timeline.nextSliceStart,
        nowSec: ctx.currentTime,
        anchorSec,
        stepSec: synth ? null : Math.max(0.001, settings.stepMs / 1000),
        leadSec: settings.startLeadMs / 1000,
        firstWindow: !started
      }));

      const cycleSec = Lfe(entry, timeMode, bpm);
      const rawBars = synth ? Math.max(1, synth.bars) : entry.bars > 0 ? entry.bars : 1;
      __XenRflLivePhase.update({
        token,
        ctx,
        anchorSec,
        durationSec: synth
          ? Math.max(
              0.25,
              ((rawBars * Math.max(1, synth.beatsPerBar) * 60) / Math.max(40, bpm || 108)) *
                tV(timeMode)
            )
          : cycleSec,
        bars: rawBars * tV(timeMode),
        rawBars,
        bpm,
        entryId: entry.id
      });
      const slot = rflRaster.slotAt(raster, startSec, anchorSec, cycleSec);
      if (!slot.audible) {
        timeline.nextSliceStart = Math.max(startSec, slot.slotEndSec);
        return lookAgain(rflRaster.waitForSlotMs(timeline.nextSliceStart, ctx.currentTime));
      }

      const audioPressureBias = holdPressure(
        getAudioPressureBias?.() ?? 0,
        ctx.currentTime,
        pressureHold
      );
      const rootHz = holdRootUnderPressure({
        liveHz: __XenBassGrid.quantizeRFL(live.current.getCurrentRootHzRef.current()),
        nowSec: ctx.currentTime,
        anchorSec,
        bpm: bpm || 108,
        pressureBias: audioPressureBias,
        state: rootHold
      }).value;
      const renderInput = {
        ctx,
        entry,
        quantizeBpm: bpm,
        rootFollowLoopTimeMode: timeMode,
        refs,
        dynamicRefs: { ...live.current, getCurrentRootHzRef: { current: () => rootHz } },
        transportAnchor: anchorSec,
        nextSliceStart: startSec,
        sessionAnchorHz,
        audioPressureBias
      };
      const rendered = synth
        ? await renderRflSynth({ ...renderInput, entryConfig: config })
        : await renderRflMaterial({
            ...renderInput,
            materialSmoothedRootHz,
            impulseRasterWindow: continuous ? null : slot
          });
      if (!isCurrent()) return;
      if (!started) {
        started = true;
        __f49ArmRFLBoundaryAttack(refs, ctx, startSec);
        notifyRflLoop({
          stage: "started",
          loopId: entry.id,
          audioNowSec: ctx.currentTime,
          startSec
        });
      }
      timeline.nextSliceStart = rendered.nextSliceStart;
      sessionAnchorHz = rendered.sessionAnchorHz;
      materialSmoothedRootHz = rendered.materialSmoothedRootHz ?? null;
      lookAgain(
        continuous
          ? rendered.delayMs
          : rflRaster.waitWithinSlotMs(rendered.delayMs, slot.slotEndSec, ctx.currentTime)
      );
    };

    /* P7.38.9: a key or the released space bar moves sounding synth notes at once instead of at the next window. */
    const reconnect = (hz, origin = "space-release") =>
      isCurrent() &&
      !!synth &&
      __xenP7389FastReconnectSynth({
        ctx,
        refs,
        targetHz: __XenBassGrid.quantizeRFL(hz),
        anchorHz: sessionAnchorHz ?? config.rootHz ?? synth.baseHz,
        timeConstantSec: origin === "keyboard" ? 0.009 : 0.006
      });
    sharedRefs.reconnectRef.current = reconnect;
    tick().catch(fail);
    return () => {
      stop();
      if (sharedRefs.reconnectRef.current === reconnect) sharedRefs.reconnectRef.current = null;
    };
  }, [
    ctx,
    nexusActive,
    rootFollowLoopActive,
    entry,
    config,
    bpm,
    timeMode,
    counterDiv,
    cycleDiv,
    clockMode,
    pattern,
    rasterMuted,
    gateOpen,
    getAudioPressureBias
  ]);
}
function mSe(e) {
  const t = Number.isFinite(e.minHz ?? NaN) ? Number(e.minHz) : 27.5,
    n = Number.isFinite(e.maxHz ?? NaN) ? Number(e.maxHz) : 3520;
  return clampNum(e.freqFromY(e.cursorY), t, n);
}
function pSe({ getCursorY: e, freqFromY: t, minHz: n = 27.5, maxHz: r = 3520 }) {
  return () => mSe({ cursorY: e(), freqFromY: t, minHz: n, maxHz: r });
}
function hSe() {
  const e = P.useRef({ inside: !1 }),
    [t, n] = P.useState(!1),
    r = P.useCallback((/** @type {boolean} */ a) => {
      e.current.inside !== a &&
        ((e.current.inside = a),
        __XenRFLPitchReentryProbe.event("rfl-playfield-gate", { inside: a }),
        n(a));
    }, []);
  return { rootFollowPlayfieldInside: t, setRootFollowPlayfieldInsideGate: r };
}
function gSe(e) {
  return null;
}
function bSe(/** @type {Xen.LiveParams} */ e, t) {
  const n = `${e.drumActive ? 1 : 0}|${e.drumPattern}|${e.drumVolume}|${e.bassActive ? 1 : 0}|${e.bassPatternMode}|${e.bassPattern}|${e.bassClipId ?? "-"}|${e.bassVolume}|${e.bassRootMode}|${e.bassRootHz}|${t}`;
  return {
    input: P.useMemo(
      () => ({
        bars: 1,
        beatsPerBar: 4,
        stepsPerBar: 16,
        drumActive: e.drumActive,
        bassActive: e.bassActive,
        drumPattern: e.drumPattern,
        bassPattern: e.bassPatternMode === "clip" ? "offbeat" : e.bassPattern,
        bassRootHz: e.bassRootMode === "fixed" ? e.bassRootHz : 55,
        drumVolume: e.drumVolume,
        bassVolume: e.bassVolume,
        audibleMinimalVoices: !0,
        shadowOnly: !0
      }),
      [
        e.bassActive,
        e.bassPattern,
        e.bassPatternMode,
        e.bassRootHz,
        e.bassRootMode,
        e.bassVolume,
        e.drumActive,
        e.drumPattern,
        e.drumVolume
      ]
    ),
    key: n
  };
}
const ySe = "xensonar-stationary-rhythm-worklet-lane-probe",
  SSe = 1,
  vSe = (e = 0) => ({
    version: SSe,
    status: "unstarted",
    processorName: ySe,
    requestedAtMs: null,
    completedAtMs: null,
    lastMessageAtMs: null,
    lastErrorAtMs: null,
    bridgeSessionId: e,
    processorGeneration: 0,
    generation: 0,
    contextState: "unknown",
    audioWorkletSupported: !1,
    secureContext: !1,
    fileOriginLikelyBlocked: !1,
    nodeCreated: !1,
    nodeConnected: !1,
    probeRunning: !1,
    audibleProbe: !1,
    audibleMinimalVoices: !1,
    probeGain: 0,
    bpm: 108,
    beatsPerBar: 4,
    stepsPerBar: 16,
    currentBar: 0,
    stepIndex: 0,
    nextStepFrame: 0,
    workletCurrentFrame: 0,
    renderQuantumSize: 0,
    readyMessageCount: 0,
    ackCount: 0,
    rejectCount: 0,
    heartbeatCount: 0,
    processorErrorCount: 0,
    processQuantumCount: 0,
    renderedFrameCount: 0,
    frameContinuityGapCount: 0,
    lateStepCount: 0,
    missedStepWindowCount: 0,
    maxStepLatenessFrames: 0,
    heartbeatJitterFrames: 0,
    activeProbeVoiceCount: 0,
    activePatternVoiceCount: 0,
    patternVersion: 0,
    pendingPatternVersion: 0,
    patternHitCount: 0,
    patternAppliedCount: 0,
    patternDeferredCount: 0,
    duplicateStepGuardCount: 0,
    processorState: "idle",
    peakAbs: 0,
    lastAcceptedType: null,
    lastRejectedType: null,
    lastRejectReason: null,
    errorMessage: null,
    detail: null,
    preservesLegacyRhythmReference: !0,
    ownsProcessorClock: !0,
    stepStreamDisabled: !0,
    patternSnapshotBridgeEnabled: !0,
    apostropheScopeIsolated: !0
  });
function ASe(e) {
  const t = P.useMemo(() => vSe(), []),
    n = P.useCallback(() => {}, []);
  return { snapshot: t, toggleProbe: n, requestSnapshot: n, sendPatternSnapshot: n };
}
function xSe({ ui: e, tempoBpm: t, ensureAudioReady: n, resolveDestination: r }) {
  return (bSe(e, t), ASe());
}
function wW(e) {
  return w5(e, "forge")
    ? "forge"
    : w5(e, "material-loop-manager")
      ? "material-loop-manager"
      : "generic";
}
function MSe(e) {
  const /** @type {HTMLElement} */ t = e;
  return !t || typeof t.closest != "function"
    ? !1
    : !!t.closest(
        '[data-wheel-allow-scroll="true"], [data-xensonar-scroll-island], [data-spectralforge-scroll-root="true"], .overflow-y-auto, .overflow-auto, .overflow-y-scroll, .overflow-scroll'
      );
}
function RSe(/** @type {string} */ e) {
  const t = e.toLowerCase();
  return kT.includes(t) || t === "#" || t === "'" || t === "ö" || t === "ä" || t === "ü";
}
function CSe(/** @type {Xen.KeyInput} */ e, /** @type {boolean} */ t) {
  return (
    e.code === "Space" ||
    e.code === "Backspace" ||
    e.code === "Backquote" ||
    e.code === "F9" ||
    e.key === "Enter" ||
    Yz(e.key) ||
    RSe(e.key) ||
    (e.code === "Tab" && t)
  );
}
function ng(e) {
  return wW(e) === "forge";
}
function kSe(e) {
  return wW(e) === "material-loop-manager";
}
function PSe(/** @type {EventTarget | null} */ e) {
  return MSe(e);
}
function ISe(/** @type {Xen.KeyInput} */ e, /** @type {boolean} */ t) {
  return CSe(e, t);
}
const ESe = [
    { value: "fungus", label: "Fungus" },
    { value: "resin", label: "Resin" },
    { value: "dust", label: "Dust" },
    { value: "glass", label: "Glass" },
    { value: "metal", label: "Metal" },
    { value: "plasma", label: "Plasma" }
  ],
  FSe = () => ({
    drone: { enabled: !0, send: 0.32, wet: 0.18 },
    particles: { enabled: !0, send: 0.16, wet: 0.08 },
    waves: { enabled: !0, send: 0.14, wet: 0.07 },
    myzel: { enabled: !0, send: 0.42, wet: 0.22 }
  }),
  TSe = () => ({
    drive: 0.44,
    color: 0.6,
    motion: 0.54,
    feedback: 0.3,
    bloom: 0.48,
    mix: 0.86,
    stereoWidth: 0.84,
    outputGain: 0.9,
    drone: { enabled: !0, send: 0.34 },
    particles: { enabled: !0, send: 0.2 },
    waves: { enabled: !0, send: 0.28 },
    myzel: { enabled: !0, send: 0.38 }
  }),
  LSe = () => ({
    drive: 0.44,
    color: 0.6,
    motion: 0.54,
    feedback: 0.3,
    bloom: 0.48,
    mix: 0.86,
    width: 0.84
  }),
  BSe = () => ({
    depth: 0.68,
    color: 0.56,
    flicker: 0.72,
    mix: 0.5,
    bassMotion: 0.44,
    outputGain: 0.92,
    waveSend: 0.72,
    bassSend: 0.48,
    bassLink: !0
  }),
  DSe = () => ({
    drone: { enabled: !1, send: 0 },
    particles: { enabled: !0, send: 0.22 },
    waves: { enabled: !0, send: 0.28 },
    myzel: { enabled: !1, send: 0.1 }
  }),
  NSe = () => ({
    amount: 0.58,
    interpretiveBias: 0.72,
    sensitivity: 0.66,
    memorySeconds: 1.6,
    densityBias: 0.5,
    weave: 0.56,
    material: "fungus",
    pitchEntropyMode: "chromatic12",
    updateMs: 120,
    drone: { enabled: !1, send: 0 },
    particles: { enabled: !0, send: 0.18 },
    waves: { enabled: !1, send: 0.06 },
    myzel: { enabled: !1, send: 0.04 }
  }),
  OSe = () => ({ avgFrameMs: 16.7, avgWorkMs: 0, workRatio: 0, taskRuns: 0, taskCount: 0 }),
  _Se = () => ({
    activeVoices: 0,
    executionHandles: 0,
    policyReservations: 0,
    releaseTimers: 0,
    hardLimit: 84,
    load: 0,
    droppedVoices: 0,
    reducedEvents: 0,
    gatedSends: 0,
    bySource: { particle: 0, wave: 0, drum: 0, other: 0 }
  }),
  zSe = Array.from({ length: 13 }, (e, t) => Math.pow(3, t / 13)),
  RW = [
    { ratio: 1 / 1, cents: 0, label: "Root" },
    { ratio: 9 / 8, cents: 203.9, label: "9/8" },
    { ratio: 6 / 5, cents: 315.6, label: "6/5" },
    { ratio: 5 / 4, cents: 386.3, label: "5/4" },
    { ratio: 4 / 3, cents: 498, label: "4/3" },
    { ratio: 11 / 8, cents: 551.3, label: "11/8" },
    { ratio: 3 / 2, cents: 701.9, label: "3/2" },
    { ratio: 8 / 5, cents: 813.7, label: "8/5" },
    { ratio: 13 / 8, cents: 840.5, label: "13/8" },
    { ratio: 5 / 3, cents: 884.3, label: "5/3" },
    { ratio: 7 / 4, cents: 968.8, label: "7/4" },
    { ratio: 15 / 8, cents: 1088.3, label: "15/8" }
  ];
RW.filter((e) => e.label !== "Root");
const jSe = [
    { value: "trip_hop", label: "Trip Hop" },
    { value: "four_on_floor", label: "Four on the Floor" },
    { value: "breakbeat", label: "Breakbeat" },
    { value: "idm", label: "IDM / Jungle" }
  ],
  GSe = [
    { value: "offbeat", label: "Offbeat Pump" },
    { value: "walking", label: "Walking Line" },
    { value: "stotter", label: "Stutter Sub" },
    { value: "arpeggio", label: "Arpeggio-Rise" }
  ];
function WSe(e, /** @type {number[]} */ t) {
  const n = Zd(e);
  return [...new Set(t.map((r) => ((r % n) + n) % n))].sort((r, a) => r - a);
}
function CW(e, t) {
  const n = Zd(e);
  return ((t % n) + n) % n;
}
function qSe(/** @type {Pick<Xen.LiveParams, 'gridTuning' | 'gridBase' | 'gridMode' | 'rememberGrid' | 'gridStates' | 'manualGridMutedSteps' | 'manualGridStepOffsets'>} */ e, t) {
  const n = { ...e.gridStates };
  n[e.gridTuning] = { mutes: [...e.manualGridMutedSteps], offsets: [...e.manualGridStepOffsets] };
  const r = Ka(t),
    a = r.some((s) => s.value === e.gridMode) ? e.gridMode : (r[0]?.value ?? "chromatic");
  let o = [],
    i = [];
  if (e.rememberGrid && n[t]) ((o = [...n[t].mutes]), (i = [...n[t].offsets]));
  else {
    const s = Zd(t);
    i = Array.from({ length: s }, () => 0);
    const l = Au(a, t);
    for (let c = 0; c < s; c += 1) l[c] || o.push(c);
  }
  return { newGridStates: n, resolvedGridMode: a, nextMutes: o, nextOffsets: i };
}
const QSe = 48,
  Ep = new Map(),
  USe = (/** @type {Pick<Xen.LiveParams, 'gridTuning' | 'gridBase' | 'manualGridMutedSteps' | 'manualGridStepOffsets'>} */ e) => {
    const t = (e.manualGridMutedSteps ?? []).join(","),
      n = (e.manualGridStepOffsets ?? [])
        .map((r, a) => (r ? `${a}:${r}` : ""))
        .filter(Boolean)
        .join(",");
    return `${e.gridTuning}|${e.gridBase.toFixed(6)}|m:${t}|o:${n}`;
  },
  KSe = (/** @type {string} */ e) => {
    const t = Ep.get(e);
    return t ? (Ep.delete(e), Ep.set(e, t), t) : null;
  },
  Q2 = (/** @type {string} */ e, t) => {
    if ((Ep.set(e, t), Ep.size > QSe)) {
      const n = Ep.keys().next().value;
      n && Ep.delete(n);
    }
    return t;
  };
function $Se(/** @type {Pick<Xen.LiveParams, 'gridTuning' | 'gridBase' | 'manualGridMutedSteps' | 'manualGridStepOffsets'>} */ e) {
  const t = USe(e),
    n = KSe(t);
  if (n) return n;
  const r = new Set(e.manualGridMutedSteps ?? []),
    a = e.manualGridStepOffsets ?? [],
    { min: o, max: i } = cw(e.gridBase);
  if (e.gridTuning === "ji")
    return Q2(
      t,
      [0.125, 0.25, 0.5, 1, 2, 4]
        .flatMap((g) =>
          fc.map((y, x) => {
            const A = (a[x] ?? 0) * 10,
              M = e.gridBase * g * y.ratio * Math.pow(2, A / 1200);
            return {
              id: `ji-${g}-${x}`,
              label: `${y.label} (${M.toFixed(1)}Hz)`,
              freq: M,
              manualMuted: r.has(x),
              modeMuted: !1,
              stepIndex: x
            };
          })
        )
        .filter((g) => g.freq >= o && g.freq <= i)
    );
  const s = Kp(e.gridTuning),
    l = AF(e.gridTuning),
    c = hc(e.gridTuning);
  if (!s.length || !Number.isFinite(l) || l <= 1) return Q2(t, []);
  const d = Math.floor(Math.log(Math.max(o, 1e-4) / Math.max(e.gridBase, 1e-4)) / Math.log(l)) - 2,
    p = Math.ceil(Math.log(Math.max(i, 1e-4) / Math.max(e.gridBase, 1e-4)) / Math.log(l)) + 2,
    f =
      e.gridTuning === "bp"
        ? "BP"
        : e.gridTuning === "gamelan"
          ? "Pelog"
          : e.gridTuning === "maqam"
            ? "Maqam"
            : (c?.family.toUpperCase() ?? "Grid"),
    b = [],
    __sr = c?.stepRatios;
  for (let g = d; g <= p; g += 1) {
    const y = Math.pow(l, g);
    s.forEach((x, A) => {
      const M = (a[A] ?? 0) * 10,
        v = e.gridBase * Math.pow(2, (x + M) / 1200) * y;
      if (v < o || v > i) return;
      const __q = __sr ? (A === 0 ? "Root" : __sr[(Math.round(x * 10) / 10).toFixed(1)]) : null,
        R = __q
          ? __q === "Root"
            ? "Root"
            : `${__q} · ${(x + M).toFixed(1)}c`
          : A === 0 && g === 0
            ? `${f} Root`
            : `${f} ${A + 1}`;
      b.push({
        id: `${e.gridTuning}-${g}-${A}`,
        label: `${R} (${v.toFixed(1)}Hz)`,
        freq: v,
        manualMuted: r.has(A),
        modeMuted: !1,
        stepIndex: A
      });
    });
  }
  return Q2(t, b);
}
const My = (/** @type {number} */ e) => {
    const t = Math.max(0, Math.floor(e / 1e3)),
      n = Math.floor(t / 60),
      r = t % 60;
    return `${n}:${r.toString().padStart(2, "0")}`;
  },
  J3 = (/** @type {number} */ e, /** @type {string | undefined} */ t) => {
    const n = clampNum(e, 0, 1);
    return t === "abrupt"
      ? 1
      : t === "linear"
        ? Math.max(0.04, 1 - n)
        : t === "bellcurve"
          ? Math.max(0.02, Math.exp(-Math.pow(n * 3.6, 2)))
          : t === "exponential"
            ? Math.max(0.02, Math.exp(-n * 5.2))
            : t === "late_falloff"
              ? n < 0.65
                ? 1 - n * 0.18
                : Math.max(0.02, 0.88 - Math.pow((n - 0.65) / 0.35, 1.35))
              : 1;
  };
function YSe(e) {
  const {
    isRecording: t,
    startedAt: n,
    markers: r,
    source: a,
    createRecordingMarker: o,
    formatRecordingMarkerMessage: i
  } = e;
  if (!t) return { accepted: !1, nextMarkers: r, nextMarker: null, message: "" };
  const s = o(n, r.length),
    l = [...r, s];
  return { accepted: !0, nextMarkers: l, nextMarker: s, message: i(l.length, s.timeMs, a) };
}
function JSe(e = Date.now(), t = Math.random().toString(36).slice(2, 7)) {
  return `logo-pulse-${e}-${t}`;
}
function ZSe(/** @type {string} */ e, t = Date.now(), n = Math.random().toString(36).slice(2, 7)) {
  return `side-pulse-${e}-${t}-${n}`;
}
/** @param {number} e start of the recording @param {number} t number of marks so far @returns {import('../ts/runtime/recorderState').RecordingMarker} */
function eve(e, t, n = performance.now()) {
  const r = clampNum(Math.round(n - e), 0, Oy);
  return { id: `marker-${r}-${t + 1}`, timeMs: r, perfMs: n, epochMs: Date.now(), usedInCrop: !1 };
}
/** @param {number} e @param {number} t @param {string} n */
function tve(e, t, n) {
  const r = n === "logo" ? " · Logo" : n === "side" ? " · Rand" : "";
  return `Marker M${e} @ ${My(t)}${r}`;
}
/** @param {any} e */
function nve(e) {
  const t = JSe();
  (e((n) => [...n, { id: t }]),
    window.setTimeout(() => {
      e((n) => n.filter((r) => r.id !== t));
    }, 1200));
}
/** @param {string} e side @param {any} t */
function e8(e, t) {
  const n = ZSe(e);
  (t((r) => [...r, { id: n, side: e }]),
    window.setTimeout(() => {
      t((r) => r.filter((a) => a.id !== n));
    }, 1200));
}
function rve(/** @type {Xen.Props<'setRecordingState' | 'recordingStartAtRef' | 'recordingMarkersRef' | 'setRecordingMarkers'>} */ e) {
  const {
      source: t = "key",
      side: h = null,
      isRecording: n,
      recordingStartAtRef: r,
      recordingMarkersRef: a,
      setRecordingMarkers: o,
      setRecordingState: i,
      onLogoPulse: s,
      onMarker: m
    } = e,
    l = r.current ?? performance.now();
  const p = YSe({
    isRecording: n,
    startedAt: l,
    markers: a.current,
    source: t,
    createRecordingMarker: eve,
    formatRecordingMarkerMessage: tve
  });
  if (!p.accepted) return !1;
  a.current = p.nextMarkers;
  o(p.nextMarkers);
  i((f) => ({ ...f, exportMessage: p.message }));
  (t === "logo" || t === "side") && s?.();
  m?.({ marker: p.nextMarker, source: t, side: h, recordingActive: !0 });
  return !0;
}
const ave = (/** @type {AudioBuffer} */ e, t = 1400) => {
    const n = Math.max(1, e.numberOfChannels),
      r = e.length;
    if (!r) return [];
    const a = Math.max(64, Math.min(t, r)),
      o = Math.max(1, Math.floor(r / a)),
      i = [];
    for (let s = 0; s < a; s += 1) {
      const l = s * o,
        c = s === a - 1 ? r : Math.min(r, l + o);
      let d = 0;
      for (let p = 0; p < n; p += 1) {
        const f = e.getChannelData(p);
        for (let b = l; b < c; b += 1) {
          const g = Math.abs(f[b] ?? 0);
          g > d && (d = g);
        }
      }
      i.push(clampNum(d, 0, 1));
    }
    return i;
  },
  ove = (/** @type {AudioBuffer} */ e, /** @type {number} */ t, /** @type {number} */ n) => {
    const r = Math.round(e.duration * 1e3),
      a = clampNum(Math.floor((t / 1e3) * e.sampleRate), 0, e.length),
      o = clampNum(Math.ceil((n / 1e3) * e.sampleRate), 0, e.length),
      i = Math.min(a, o),
      s = Math.max(a, o),
      l = Math.max(i + 1, s),
      c = e.getChannelData(0),
      d = e.numberOfChannels > 1 ? e.getChannelData(1) : c;
    return {
      left: c.slice(i, l),
      right: d.slice(i, l),
      durationMs: clampNum(Math.round(((l - i) / e.sampleRate) * 1e3), 0, r)
    };
  };
/** Clears everything about the previous take.
 * @param {Xen.Props<'recordedBufferRef' | 'recordingStartAtRef' | 'recordingMarkersRef' | 'setRecordingMarkers' | 'setRecordingCrop' | 'setRecordingCropDraft'>} e */
function ive(e) {
  const {
    recordedBufferRef: t,
    recordingChunksRef: n,
    recordingStartAtRef: r,
    recordingMarkersRef: a,
    setRecordingMarkers: o,
    setRecordingWaveform: i,
    setRecordingCrop: s,
    setRecordingCropDraft: l,
    setRecordingPlayheadMs: c,
    updateRecordingPreviewUrl: d
  } = e;
  ((t.current = null),
    (n.current = []),
    (r.current = performance.now()),
    (a.current = []),
    o([]),
    i([]),
    s(null),
    l(null),
    c(0),
    d(null));
}
/** @param {string} e */
function PW(e) {
  return e === "without_drums" ? "without drums" : "with drums";
}
/** @param {string} e */
function sve(e) {
  return {
    isRecording: !0,
    hasTake: !1,
    longSessionTake: !1,
    spilledToDisk: !1,
    longSessionParts: 0,
    longSessionPartIndex: 0,
    longTakeId: null,
    durationMs: 0,
    exportStatus: "idle",
    exportMessage: `Recording in progress (${PW(e)}) · automatic disk archive past 15 min (up to 2 h).`
  };
}
function lve() {
  return { isRecording: !1, exportStatus: "error", exportMessage: "Recorder error." };
}
function cve() {
  return {
    isRecording: !1,
    exportStatus: "error",
    exportMessage: "Audio could not be initialized."
  };
}
function uve() {
  return {
    isRecording: !1,
    hasTake: !1,
    exportStatus: "error",
    exportMessage: "Take could not be decoded."
  };
}
/** @param {{ mode: string; decoded: AudioBuffer; markerCount: number }} e */
function dve(e) {
  const { mode: t, decoded: n, markerCount: r } = e,
    a = PW(t);
  return {
    isRecording: !1,
    durationMs: Math.min(Oy, Math.round(n.duration * 1e3)),
    hasTake: n.duration > 0,
    exportStatus: "ready",
    exportMessage: r > 0 ? `Take ready (${a}, ${r} markers).` : `Take ready (${a}).`
  };
}
/** @param {number} e */
function mve(e, t = performance.now()) {
  return clampNum(Math.round(t - e), 0, Oy);
}
function pve(/** @type {Xen.Props<'setRecordingState' | 'recordedBufferRef' | 'recordingMarkersRef' | 'lastRecordingSourceModeRef'> & { longSinkRef: Xen.Ref<{ id: string; meta: import('../ts/runtime/longRecording').LongTake } | null> }} */ e) {
  const {
    ctx: t,
    recorder: n,
    mimeType: r,
    recordingChunksRef: a,
    recordedBufferRef: o,
    recordingMarkersRef: i,
    lastRecordingSourceModeRef: s,
    updateRecordingPreviewUrl: l,
    setRecordingWaveform: c,
    setRecordingPlayheadMs: d,
    setRecordingState: p,
    isDiscarded: q
  } = e;
  const chunks = a.current;
  return async () => {
    try {
      if (q?.(n)) return;
      if (n.__xenLongSessionSink) {
        const meta = n.__xenLongSessionSink.meta;
        if (!meta || !meta.frames) throw Error("Long session has no persisted PCM.");
        if (q?.(n)) return;
        e.longSinkRef.current = { id: meta.id, meta };
        o.current = null;
        l(null);
        c([]);
        d(0);
        const parts = __xenLongMasterPCM.numberOfSegments(meta);
        p((state) => ({
          ...state,
          isRecording: !1,
          hasTake: !0,
          longSessionTake: true,
          spilledToDisk: true,
          longSessionParts: parts,
          longSessionPartIndex: 0,
          longTakeId: meta.id,
          filenameBase: meta.filenameBase || state.filenameBase,
          liveBpm: meta.liveBpm ?? state.liveBpm,
          durationMs: Math.round((meta.frames / meta.sampleRate) * 1000),
          exportStatus: "ready",
          exportMessage: `Long session safely archived (${meta.frames} PCM frames). Export as one continuous WAV/FLAC; no full AudioBuffer created.`
        }));
        e.refreshLongArchives?.();
        e.onLongTakeReady?.(meta);
        if (typeof __XenAcousticSync !== "undefined") __XenAcousticSync.discard();
        return;
      }
      const f = n.__xenPcmCapture
        ? n.toWavBlob()
        : new Blob(chunks, { type: n.mimeType || r || "audio/webm" });
      const g = n.__xenPcmCapture
        ? await n.toAudioBuffer(t, () => q?.(n))
        : await t.decodeAudioData(await f.arrayBuffer());
      if (q?.(n)) return;
      l(f);
      if (q?.(n)) return;
      ((o.current = g),
        typeof __XenAcousticSync !== "undefined" && __XenAcousticSync.resolved(g, i.current),
        c(ave(g)),
        d(0));
      const y = i.current.length,
        x = dve({ mode: s.current, decoded: g, markerCount: y });
      x.exportMessage += n.__xenPcmCapture
        ? " · PCM Float32 (lossless)"
        : " · Browser codec (lossy fallback)";
      p((A) => ({ ...A, ...x }));
    } catch (error) {
      if (q?.(n)) return;
      console.error("[xensonar] Master take finalize failed", error);
      l(null);
      const f = uve();
      p((b) => ({
        ...b,
        ...f,
        exportMessage: `Take finalize failed: ${error instanceof Error ? error.message : String(error)}`
      }));
    } finally {
      n.release?.();
      eL("recording-media-recorder-onstop-completed");
    }
  };
}
function hve(/** @type {Xen.Props<'setRecordingState' | 'recordingStopTimerRef'>} */ e) {
  const { recordingStopTimerRef: t, mediaRecorderRef: n, setRecordingState: r } = e;
  t.current !== null &&
    (window.clearTimeout(t.current), TV("recording-stop-cleared-timeout"), (t.current = null));
  const a = n.current;
  (!!a && a.state !== "inactive" ? a.stop() : eL("recording-stop-media-recorder-already-inactive"),
    r((i) => ({
      ...i,
      isRecording: !1,
      ...(a?.__xenLongSessionSink || a?.__xenSpilledToDisk
        ? { exportStatus: "saving", exportMessage: "Saving final PCM blocks to browser storage…" }
        : {})
    })));
}
async function fve(/** @type {Xen.Props<'setRecordingState' | 'lastRecordingSourceModeRef' | 'recordedBufferRef' | 'recordingStartAtRef' | 'recordingMarkersRef' | 'setRecordingMarkers' | 'setRecordingCrop' | 'setRecordingCropDraft' | 'recordingStopTimerRef'> & { recordingSourceMode: import('../ts/runtime/recorderState').TakeSource; longSinkRef: Xen.Ref<{ id: string; meta: import('../ts/runtime/longRecording').LongTake } | null> }} */ e) {
  const {
    ensureAudioReady: t,
    recordingSourceMode: n,
    lastRecordingSourceModeRef: r,
    ensureRecordingDestination: a,
    recordedBufferRef: o,
    recordingChunksRef: i,
    recordingStartAtRef: s,
    recordingMarkersRef: l,
    setRecordingMarkers: c,
    setRecordingWaveform: d,
    setRecordingCrop: p,
    setRecordingCropDraft: f,
    setRecordingPlayheadMs: b,
    updateRecordingPreviewUrl: g,
    getSupportedRecordingMimeType: y,
    mediaRecorderRef: x,
    setRecordingState: A,
    stopRecording: M,
    recordingStopTimerRef: v,
    maxRecordingMs: w,
    longSessionMode: longMode = false,
    longSinkRef: longSinkRef,
    spilloverThresholdSec = 900
  } = e;
  if (x.current && ["recording", "starting"].includes(x.current.state)) return;
  const pendingCapture = {
    state: "starting",
    cancelled: false,
    stop() {
      this.cancelled = true;
      this.state = "inactive";
    }
  };
  x.current = pendingCapture;
  /** @type {any} */
  let captureCandidate = null;
  let /** @type {number | null} */ capturedBpm = null;
  try {
    const live = Number(__XenMainRoomSessionBridge.liveClock().bpm);
    if (Number.isFinite(live) && live > 0) capturedBpm = live;
  } catch {}
  try {
    const R = await t(),
      k = n;
    if (x.current !== pendingCapture || pendingCapture.cancelled) return;
    r.current = k;
    const I = a(R, k);
    if (!I) return;
    ive({
      recordedBufferRef: o,
      recordingChunksRef: i,
      recordingStartAtRef: s,
      recordingMarkersRef: l,
      setRecordingMarkers: c,
      setRecordingWaveform: d,
      setRecordingCrop: p,
      setRecordingCropDraft: f,
      setRecordingPlayheadMs: b,
      updateRecordingPreviewUrl: g
    });
    let /** @type {any} */ F,
      E = "audio/wav",
      /** @type {import('../ts/runtime/longRecording').LongTakeWriter | null} */ longSink = null;
    const createDiskSink = async (/** @type {number} */ sampleRate) => {
      const sink = await __xenLongMasterPCM.create(sampleRate);
      sink.metadata = () => ({
        markers: l.current.slice(),
        filenameBase: String(e.filenameBase || "").trim() || "xensonar-take",
        sourceMode: k,
        liveBpm: capturedBpm
      });
      return sink;
    };
    const spilloverOptions = longMode
      ? null
      : {
          thresholdFrames: Math.round(Math.max(1, spilloverThresholdSec) * R.sampleRate),
          createSink: createDiskSink,
          onSpilloverStart: () => {
            A((st) =>
              st.isRecording
                ? {
                    ...st,
                    spilledToDisk: true,
                    exportMessage:
                      "Passed 15 min · seamlessly switching to lossless disk archive (up to 2 h)…"
                  }
                : st
            );
          },
          onSpilloverComplete: () => {
            A((st) =>
              st.isRecording
                ? {
                    ...st,
                    spilledToDisk: true,
                    exportMessage: "Disk-backed archive active (lossless Float32 PCM, up to 2 h)."
                  }
                : st
            );
          },
          onSpilloverError: (/** @type {any} */ err) => {
            A((st) => ({
              ...st,
              exportStatus: "error",
              exportMessage: `Automatic disk-archive switch failed: ${err?.message || err}`
            }));
          }
        };
    try {
      if (longMode) longSink = await createDiskSink(R.sampleRate);
      F = await __xenCreateMasterPCMRecorder(
        R,
        I.stream,
        I.__xenPcmTap,
        __XenPcmCaptureStatus,
        longSink,
        spilloverOptions
      );
    } catch (error) {
      if (longSink) await longSink.discard().catch(() => {});
      if (longMode) throw error;
      console.warn("[xensonar][recorder] PCM unavailable; Browser-Codec fallback", error);
      E = y();
      F = E ? new MediaRecorder(I.stream, { mimeType: E }) : new MediaRecorder(I.stream);
    }
    captureCandidate = F;
    if (x.current !== pendingCapture || pendingCapture.cancelled) {
      F.abort?.();
      return;
    }
    // Start markers/timer only after module loading, at the actual capture connection.
    s.current = performance.now();
    ((x.current = F),
      Ege(k, E || "default"),
      (F.ondataavailable = (B) => {
        B.data.size > 0 && i.current.push(B.data);
      }),
      (F.onerror = (/** @type {any} */ event) => {
        f3("recording-media-recorder-error-event");
        const B = lve();
        const reason = event?.error?.message;
        A((O) => ({
          ...O,
          ...B,
          exportMessage: reason
            ? `Recorder stopped: ${reason}. Previously written disk blocks may be recoverable after reopening.`
            : B.exportMessage
        }));
      }),
      (F.onstop = pve({
        ctx: R,
        recorder: F,
        mimeType: E,
        recordingChunksRef: i,
        recordedBufferRef: o,
        recordingMarkersRef: l,
        lastRecordingSourceModeRef: r,
        updateRecordingPreviewUrl: g,
        setRecordingWaveform: d,
        setRecordingPlayheadMs: b,
        setRecordingState: A,
        longSinkRef,
        refreshLongArchives: e.refreshLongArchives,
        onLongTakeReady: e.onLongTakeReady,
        isDiscarded: (B) => x.current !== B || e.discardedRecordersRef?.current?.has(B)
      })),
      F.start(250),
      typeof __XenAcousticSync !== "undefined" &&
        __XenAcousticSync.begin({ startedPerfMs: s.current, sourceMode: k }),
      (v.current = window.setTimeout(() => M(), w)),
      Fge(w));
    const L = sve(k);
    A((B) => ({ ...B, ...L, liveBpm: capturedBpm ?? B.liveBpm }));
  } catch (error) {
    captureCandidate?.abort?.();
    if (x.current === pendingCapture || x.current === captureCandidate) x.current = null;
    console.error("[xensonar] recorder start error", error);
    f3("recording-audio-init-or-recorder-construction-failed");
    const R = cve();
    A((k) => ({
      ...k,
      ...R,
      exportMessage: `Recording could not start: ${error instanceof Error ? error.message : String(error)}`
    }));
  }
}
function t8(/** @type {Xen.Props<'setRecordingState' | 'recordingStartAtRef' | 'recordingMarkersRef' | 'setRecordingMarkers'>} */ e) {
  const {
    source: t = "key",
    side: h = null,
    isRecording: n,
    recordingStartAtRef: r,
    recordingMarkersRef: a,
    setRecordingMarkers: o,
    setRecordingState: i,
    setLogoMarkerPulses: s,
    onMarker: m
  } = e;
  return rve({
    source: t,
    side: h,
    isRecording: n,
    recordingStartAtRef: r,
    recordingMarkersRef: a,
    setRecordingMarkers: o,
    setRecordingState: i,
    onLogoPulse: typeof s === "function" ? () => nve(s) : void 0,
    onMarker: m
  });
}
/** @param {number} e 0…1 @param {number} t 0…1 @param {number} n length in ms @returns {import('../ts/runtime/recorderState').TakeRange} */
function U2(e, t, n) {
  return { startMs: Math.round(Math.min(e, t) * n), endMs: Math.round(Math.max(e, t) * n) };
}
/** @param {import('../ts/runtime/recorderState').TakeRange} e */
function gve(e) {
  return Math.abs(e.endMs - e.startMs);
}
function bve(/** @type {number} */ e, /** @type {number} */ t, n) {
  return n(Math.round(e * t), 0, t);
}
/** Length of the take in ms. @param {AudioBuffer | null | undefined} e @param {number} t if it is not in memory */
function IW(e, t) {
  return e ? Math.round(e.duration * 1e3) : t;
}
function K2(/** @type {HTMLElement | null} */ e, /** @type {number} */ t) {
  if (!e) return 0;
  const n = e.getBoundingClientRect();
  return n.width ? clampNum((t - n.left) / n.width, 0, 1) : 0;
}
/** Marks the ones inside a section that was exported. @param {import('../ts/runtime/recorderState').RecordingMarker[]} e @param {import('../ts/runtime/recorderState').TakeRange} t */
function EW(e, t) {
  return e.map((n) =>
    n.timeMs >= t.startMs && n.timeMs <= t.endMs ? { ...n, usedInCrop: !0 } : n
  );
}
