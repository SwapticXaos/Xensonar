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
function fM(e) {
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
function $ye(e, t) {
  if (!e) return { startOffsetSec: 0, peakScale: 1, minAttackSec: 0.003, minReleaseSec: 0.02 };
  const n = Math.max(1, e.onsetCount),
    r = Math.max(1, e.activeEventCount / 72),
    a = Me(1 / Math.sqrt(n * 0.62) / Math.sqrt(r * 0.22), 0.42, 1),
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
function Xye(e) {
  return e === "tritave" ? 3 : 2;
}
function Yye(e) {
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
function Jye(e) {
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
    x = [];
  for (let A = b; A <= g; A += 1) {
    const M = o + A * a;
    for (const v of n.notes) {
      const w = p.get(v.trackId);
      if (!w || w.enabled === !1 || !d.has(w.id) || v.velocity <= 0 || w.volume <= 0 || v.gate <= 0)
        continue;
      const R = M + Math.max(0, v.startBeat) * r,
        k = Math.max(0.04, Math.max(0.0625, v.durationBeats) * r * Me(v.gate ?? 1, 0.05, 2)),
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
function Zye(e, t) {
  if (!t || !t.oscillators.length) return e;
  const n = 1 + Me(t.drive, 0, 1) * 0.28;
  return {
    ...e,
    oscillators: t.oscillators.map((r) => ({
      type: r.type,
      gain: Me(r.gain * n, 0.01, 0.48),
      freqMul: Me(r.freqMul, 0.125, 8),
      detune: Me(r.detune, -1200, 1200)
    })),
    filterType: t.filterType,
    filterFrequency: Me(t.filterFrequency, 160, 7200),
    filterQ: Me(t.filterQ, 0.1, 8),
    attackScale: Me(t.attackScale, 0.005, 0.6),
    releaseScale: Me(t.releaseScale, 0.04, 1.4),
    transientGain: Me(t.transientGain, 0, 0.45),
    panSpread: Me(t.panSpread, 0, 0.65)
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
function nSe(e) {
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
const gM = (e, t, n) => Math.max(t, Math.min(n, Number.isFinite(e) ? e : t));
function rSe(e) {
  const { now: t, voice: n } = e,
    r = Number.isFinite(n.endTime) ? n.endTime : t;
  return r < t - 0.08
    ? "retired"
    : r < t + 0.018
      ? "stealable"
      : r < t + 0.09
        ? "releasing"
        : "active";
}
function P0(e) {
  const t = String(e || "").trim(),
    n = t.split(":")[0] || t;
  return n.split("@")[0] || n || t;
}
function aSe(e) {
  return e !== "legacy";
}
function oSe(e) {
  const t = Math.max(1, Math.round(e.maxPoolSize ?? 48));
  return {
    version: 1,
    mode: "legacy",
    audiblePath: "legacy-main-thread",
    preservesLegacyPath: !0,
    now: Number.isFinite(e.now) ? e.now : 0,
    plannedVoiceCount: e.eventCount,
    scheduledVoiceCount: e.eventCount,
    pooledVoiceCount: 0,
    existingVoiceCount: Math.max(0, Math.round(e.existingVoiceCount)),
    activeVoiceCount: 0,
    releasingVoiceCount: 0,
    stealableVoiceCount: 0,
    retiredVoiceCount: 0,
    staleEventCount: 0,
    lateEventCount: 0,
    wouldReuseVoiceCount: 0,
    wouldCreateVoiceCount: e.eventCount,
    wouldStealVoiceCount: 0,
    maxPoolPressure: gM(e.eventCount / t, 0, 4),
    densityScale: e.crisisEnvelope.densityScale,
    staleWindowMs: e.crisisEnvelope.staleWindowMs,
    sourcePresetId: e.crisisEnvelope.sourcePresetId,
    lifecycleStateByVoiceId: {}
  };
}
function AW(e) {
  return (e.sourceKind ?? "synth-live") === "synth-live";
}
function xW(e) {
  const t = {},
    n = new Set();
  let r = 0,
    a = 0,
    o = 0,
    i = 0;
  return (
    e.activeSynthVoices.forEach((s, l) => {
      const c = rSe({ now: e.now, voice: s });
      ((t[l] = c),
        c === "active"
          ? ((r += 1), n.add(P0(l)))
          : c === "releasing"
            ? ((a += 1), n.add(P0(l)))
            : c === "stealable"
              ? ((o += 1), n.add(P0(l)))
              : (i += 1));
    }),
    {
      lifecycleStateByVoiceId: t,
      reusableFamilies: n,
      activeVoiceCount: r,
      releasingVoiceCount: a,
      stealableVoiceCount: o,
      retiredVoiceCount: i
    }
  );
}
function iSe(e) {
  return e.events.map((t) => {
    const n = e.getNoteStart(t),
      r = Math.max(0.001, e.getNoteDuration(t)),
      a = e.getId(t),
      o = e.getSourceKind?.(t) ?? null,
      i = e.getNoteClass?.(t) ?? null,
      s = e.getPresetId?.(t) ?? null,
      l = Math.max(1e-4, e.getTargetFrequency(t));
    return {
      id: a,
      voiceKey: [P0(a), o ?? "unknown", i ?? "standard", s ?? "default"].join("::"),
      noteStart: n,
      noteEnd: n + r,
      targetFrequency: l,
      sourceKind: o,
      noteClass: i,
      presetId: s
    };
  });
}
function X3(e) {
  const t = Number.isFinite(e.now) ? e.now : 0,
    n = gM(e.crisisEnvelope.staleWindowMs, 8, 160) / 1e3,
    r = xW({ now: t, activeSynthVoices: e.activeSynthVoices });
  let a = 0,
    o = 0,
    i = 0,
    s = 0;
  for (const b of e.events) {
    if (b.noteEnd < t - n) {
      a += 1;
      continue;
    }
    b.noteStart < t && (o += 1);
    const g = P0(b.id);
    AW(b) && r.reusableFamilies.has(g) ? (i += 1) : (s += 1);
  }
  const l = Math.max(1, Math.round(e.maxPoolSize ?? 48)),
    c = Math.max(0, Math.round(e.scheduledVoiceCount ?? e.events.length)),
    d = (r.activeVoiceCount + r.releasingVoiceCount + c) / l,
    p = Math.max(0, r.activeVoiceCount + r.releasingVoiceCount + c - l),
    f = e.mode ?? "shadow-plan";
  return {
    version: 1,
    mode: f,
    audiblePath:
      f === "main-thread-pool"
        ? "main-thread-pooled-direct"
        : f === "worklet-shadow"
          ? "worklet-shadow-muted"
          : f === "worklet-direct-pilot"
            ? "worklet-direct-pilot"
            : f === "worklet-granular-shadow" || f === "worklet-buffer-shadow"
              ? "worklet-shadow-muted"
              : f === "worklet-granular-pilot"
                ? "worklet-granular-pilot"
                : f === "worklet-stable-lane-pilot"
                  ? "worklet-stable-lane-pilot"
                  : f === "worklet-stable-lane-primary-audition"
                    ? "worklet-stable-lane-primary-audition"
                    : f === "worklet-granular-primary-candidate"
                      ? "worklet-granular-primary-candidate"
                      : "legacy-main-thread",
    preservesLegacyPath: !0,
    now: t,
    plannedVoiceCount: e.events.length,
    scheduledVoiceCount: c,
    pooledVoiceCount: Math.max(0, Math.round(e.pooledVoiceCount ?? 0)),
    existingVoiceCount: e.activeSynthVoices.size,
    activeVoiceCount: r.activeVoiceCount,
    releasingVoiceCount: r.releasingVoiceCount,
    stealableVoiceCount: r.stealableVoiceCount,
    retiredVoiceCount: r.retiredVoiceCount,
    staleEventCount: a,
    lateEventCount: o,
    wouldReuseVoiceCount: i,
    wouldCreateVoiceCount: s,
    wouldStealVoiceCount: p,
    maxPoolPressure: gM(d, 0, 4),
    densityScale: e.crisisEnvelope.densityScale,
    staleWindowMs: e.crisisEnvelope.staleWindowMs,
    sourcePresetId: e.crisisEnvelope.sourcePresetId,
    lifecycleStateByVoiceId: r.lifecycleStateByVoiceId
  };
}
function sSe(e) {
  if (e.mode === "legacy")
    return {
      eventsToSchedule: e.events,
      summary: oSe({
        now: e.now,
        eventCount: e.events.length,
        existingVoiceCount: e.activeSynthVoices.size,
        crisisEnvelope: e.crisisEnvelope,
        maxPoolSize: e.maxPoolSize
      })
    };
  if (e.mode !== "main-thread-pool") {
    const a =
      e.mode === "worklet-shadow"
        ? "worklet-shadow"
        : e.mode === "worklet-direct-pilot"
          ? "worklet-direct-pilot"
          : e.mode === "worklet-granular-shadow"
            ? "worklet-granular-shadow"
            : e.mode === "worklet-buffer-shadow"
              ? "worklet-buffer-shadow"
              : e.mode === "worklet-granular-pilot"
                ? "worklet-granular-pilot"
                : e.mode === "worklet-stable-lane-pilot"
                  ? "worklet-stable-lane-pilot"
                  : e.mode === "worklet-stable-lane-primary-audition"
                    ? "worklet-stable-lane-primary-audition"
                    : e.mode === "worklet-granular-primary-candidate"
                      ? "worklet-granular-primary-candidate"
                      : "shadow-plan";
    return {
      eventsToSchedule: e.events,
      summary: X3({
        now: e.now,
        activeSynthVoices: e.activeSynthVoices,
        events: e.shadowEvents,
        crisisEnvelope: e.crisisEnvelope,
        maxPoolSize: e.maxPoolSize,
        mode: a,
        scheduledVoiceCount: e.events.length,
        pooledVoiceCount: 0
      })
    };
  }
  const t = xW({ now: e.now, activeSynthVoices: e.activeSynthVoices }),
    n = [];
  let r = 0;
  return (
    e.events.forEach((a, o) => {
      const i = e.shadowEvents[o];
      if (!i) {
        n.push(a);
        return;
      }
      const s = gM(e.crisisEnvelope.staleWindowMs, 8, 160) / 1e3;
      if (i.noteEnd < e.now - s) return;
      const c = P0(i.id);
      if (AW(i) && t.reusableFamilies.has(c) && i.noteEnd > e.now + 0.018) {
        r += 1;
        return;
      }
      n.push(a);
    }),
    {
      eventsToSchedule: n,
      summary: X3({
        now: e.now,
        activeSynthVoices: e.activeSynthVoices,
        events: e.shadowEvents,
        crisisEnvelope: e.crisisEnvelope,
        maxPoolSize: e.maxPoolSize,
        mode: "main-thread-pool",
        scheduledVoiceCount: n.length,
        pooledVoiceCount: r
      })
    }
  );
} /* LIVE-TEMPO-01: the RFL synth pattern plans notes in its own constant-tempo time; during/after a Live Room tempo ramp the window is
   handed over in follower time and the notes come back in audio time (start, end, length follow the gliding beat). No ramp: unchanged. */
function __xenLiveTempoWarpEvents(F, anchor, bpm) {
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
async function lSe(e) {
  const { renderArgs: t, scheduleDirectNote: n } = e,
    {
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
  const A = Me(__XenBassGrid.quantizeRFL(l.getCurrentRootHzRef.current()), 27.5, 3520);
  let M = t.sessionAnchorHz;
  (!Number.isFinite(M ?? NaN) || M === null) &&
    (M = Number.isFinite(a.rootHz ?? NaN)
      ? Math.max(1, Number(a.rootHz))
      : Math.max(1, d.baseHz || A));
  const v = Me(A / Math.max(1, M), 0.125, 8);
  (Bye({ now: r.currentTime, activeSynthVoices: s.activeSynthVoicesRef.current }),
    Dye({ now: r.currentTime, ratio: v, activeSynthVoices: s.activeSynthVoicesRef.current }),
    __xenRflNodalRetune(s, r.currentTime, v),
    __xenRflEntRetune(s, r.currentTime, v),
    Fn(s.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "retune-sample",
      audioNowSec: r.currentTime,
      detail: {
        mode: "synth-direct",
        targetHz: A,
        sessionAnchorHz: M,
        ratio: v,
        activeSynthVoices: s.activeSynthVoicesRef.current.size
      }
    }));
  const w = tW({ policy: t.rootFollowPolicy, pressureBias: t.audioPressureBias ?? 0 }),
    R = nW({
      settings: Fw(l.granularSettingsRef.current, l.granulationModeRef.current),
      envelope: w
    }),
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
        nextSliceStart: __XenLiveTempo.toFollower(x, c, i),
        horizon: __XenLiveTempo.toFollower(E, c, i),
        sessionAnchorHz: M,
        ratio: v
      }),
      c,
      i
    ),
    L = jbe({
      events: F.events,
      envelope: w,
      currentTime: r.currentTime,
      getEventTime: (V) => V.renderStart,
      getEventClass: (V) => `${V.renderSourceKind}:${V.track.id}`
    }),
    B = t.rootFollowPolicy?.voiceEngineMode ?? "legacy",
    O = aSe(B)
      ? iSe({
          events: L,
          getId: (V) => V.note.id,
          getNoteStart: (V) => V.noteStart,
          getNoteDuration: (V) => V.noteDuration,
          getTargetFrequency: (V) => V.targetFrequency,
          getSourceKind: (V) => V.renderSourceKind,
          getNoteClass: (V) => V.note.noteClass ?? null,
          getPresetId: (V) => V.presetId
        })
      : [],
    T = sSe({
      mode: B,
      now: r.currentTime,
      activeSynthVoices: s.activeSynthVoicesRef.current,
      events: L,
      shadowEvents: O,
      crisisEnvelope: w,
      maxPoolSize: 48
    }),
    _ = T.summary,
    G = T.eventsToSchedule;
  let j = G,
    N = 0,
    W = null;
  if (t.rootFollowPolicy?.voiceEngineMode === "worklet-shadow")
    mye({
      ctx: r,
      audioNowSec: r.currentTime,
      shadowEvents: O,
      voicePool: _,
      crisisEnvelope: w,
      trafficRef: s.trafficRef
    });
  else if (t.rootFollowPolicy?.voiceEngineMode === "worklet-direct-pilot") {
    const V = G.filter(
        (H) =>
          H.renderSourceKind === "synth-live" &&
          !H.note.carrierIntegralTimbre &&
          !o.synthPatch?.carrierIntegralTimbre &&
          !H.note.localField &&
          !H.note.compiledGainCurve &&
          !H.note.compiledPitchSemitones
      ).map((H) => ({
        id: H.note.id,
        startSec: Math.max(r.currentTime + 0.002, H.noteStart),
        endSec: Math.max(H.noteStart + 0.024, H.noteStart + H.noteDuration),
        frequencyHz: H.targetFrequency,
        gain: Me(
          (H.note.velocity ?? 0.8) * (H.track.volume ?? 0.8) * 0.045 * w.densityScale,
          0.006,
          0.16
        )
      })),
      U = await pye({
        ctx: r,
        audioNowSec: r.currentTime,
        pilotEvents: V,
        shadowEvents: O,
        voicePool: _,
        crisisEnvelope: w,
        trafficRef: s.trafficRef
      });
    ((N = U.postedEventCount),
      (W = U.fallbackReason),
      U.handledEventIds.size > 0 && (j = G.filter((H) => !U.handledEventIds.has(H.note.id))));
  }
  (L.length > 0 || _.existingVoiceCount > 0) &&
    Fn(s.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "direct-event-window",
      audioNowSec: r.currentTime,
      detail: {
        eventCount: j.length,
        originalEventCount: F.events.length,
        ratio: v,
        horizonSec: E,
        nextSliceStart: x,
        crisis: {
          densityScale: w.densityScale,
          densityReduction: w.densityReduction,
          lateGrainStrategy: w.lateGrainStrategy,
          staleWindowMs: w.staleWindowMs
        },
        voicePoolShadow: {
          mode: _.mode,
          audiblePath: _.audiblePath,
          preservesLegacyPath: _.preservesLegacyPath,
          plannedVoiceCount: _.plannedVoiceCount,
          scheduledVoiceCount: _.scheduledVoiceCount,
          workletDirectPilotPostedCount: N,
          workletDirectPilotFallbackReason: W,
          pooledVoiceCount: _.pooledVoiceCount,
          existingVoiceCount: _.existingVoiceCount,
          activeVoiceCount: _.activeVoiceCount,
          releasingVoiceCount: _.releasingVoiceCount,
          stealableVoiceCount: _.stealableVoiceCount,
          staleEventCount: _.staleEventCount,
          lateEventCount: _.lateEventCount,
          wouldReuseVoiceCount: _.wouldReuseVoiceCount,
          wouldCreateVoiceCount: _.wouldCreateVoiceCount,
          wouldStealVoiceCount: _.wouldStealVoiceCount,
          maxPoolPressure: _.maxPoolPressure,
          workletShadowMuted: _.mode === "worklet-shadow",
          workletDirectPilotActive: t.rootFollowPolicy?.voiceEngineMode === "worklet-direct-pilot"
        }
      }
    });
  d.nodalInstruments !== void 0 ||
  d.notes.some((V) => (V.instrumentPresetOverride ?? "").startsWith("nodal:")) ||
  d.tracks.some((V) => (V.instrumentPreset ?? "").startsWith("nodal:"))
    ? __xenRflNodalPrepare(r, s, d)
    : 0;
  __xenRflEntPrepare(r, s, d, v, p);
  for (const V of j)
    n({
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
      velocity: Me(V.note.velocity ?? 0.8, 0, 1),
      trackVolume: Me(V.track.volume ?? 0.8, 0, 1),
      trackPan: Me(V.note.panOverride ?? V.track.pan ?? 0, -1, 1),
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
function cSe(e) {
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
      attack: Math.max(L.attack, Math.min(i * 0.8, e.fadeInSec ?? 0)),
      release: Math.max(L.release, Math.min(i * 0.8, e.fadeOutSec ?? 0)),
      trackPan: p,
      localField: M
    });
  }
}
async function uSe(e) {
  return lSe({ renderArgs: e, scheduleDirectNote: cSe });
}
async function MW(e) {
  return uSe(e);
}
function dSe({
  audioCtx: e,
  nexusActive: t,
  rootFollowLoopActive: n,
  selectedRootFollowLoop: r,
  selectedRootFollowLoopConfig: a,
  quantizeBpm: o,
  rootFollowLoopTimeMode: i,
  rootFollowLoopVolume: s,
  rootFollowLoopGranulationMode: l,
  rootFollowGranularSettings: c,
  rootFollowImpulsRasterEvery: d,
  rootFollowImpulsRasterCycleDiv: p,
  rootFollowImpulsRasterClockMode: f,
  rootFollowImpulsRasterPattern: b,
  rootFollowImpulsRasterMuted: __rasterMuted = false,
  refs: g,
  getRhythmBus: y,
  rootFollowPreviewActive: x,
  rootFollowPlayfieldInside: A,
  playfieldCursorInside: M,
  ensureMyzelPostFxRouter: v,
  getForgeSend: w,
  getCurrentRootHz: R,
  getAudioPressureBias: k,
  rootFollowPolicy: I
}) {
  /* LIVE-TEMPO-01: the loop keeps the tempo it started with while a ramp runs and when it lands (the map warps it); a jump restarts it as before */ o =
    __XenLiveTempo.followKey(o);
  const gateView = P.useRef({ preview: x, inside: A });
  gateView.current.preview = x;
  gateView.current.inside = A;
  const E = P.useRef(Fbe()),
    F = P.useRef(!1),
    L = P.useRef(!1),
    B = P.useRef({ holdUntilSec: 0, heldPressure: 0 }),
    O = P.useRef({
      volumeRef: { current: s },
      getRhythmBusRef: { current: y },
      ensureMyzelPostFxRouterRef: { current: v },
      getForgeSendRef: { current: w },
      getCurrentRootHzRef: { current: R },
      granulationModeRef: { current: l },
      granularSettingsRef: { current: c }
    });
  (P.useEffect(() => {
    ((O.current.volumeRef.current = s), e && __f49SetRFLVolume(g, e, s));
  }, [e, s]),
    P.useEffect(() => {
      ((O.current.getRhythmBusRef.current = y),
        (O.current.ensureMyzelPostFxRouterRef.current = v),
        (O.current.getForgeSendRef.current = w),
        (O.current.getCurrentRootHzRef.current = R),
        (O.current.granulationModeRef.current = l),
        (O.current.granularSettingsRef.current = c));
    }, [y, v, w, R, l, c]),
    P.useEffect(() => {
      const T = r,
        _ = a,
        G = e,
        j = M,
        N = !!T,
        W = gge({
          audioCtx: G,
          nexusActive: t,
          rootFollowLoopActive: n,
          effectivePlaybackGate: j,
          selectedEntryExists: N
        });
      if (!G || !t || !n || !M || !T) {
        delete g.__xenP7389FastReconnect;
        (Ys({
          stage: "gate-close",
          audioNowSec: G?.currentTime ?? null,
          token: g.tokenRef.current,
          entry: T,
          entryConfig: _,
          rootFollowLoopActive: n,
          rootFollowPreviewActive: gateView.current.preview,
          rootFollowPlayfieldInside: gateView.current.inside,
          effectivePlaybackGate: j,
          selectedEntryExists: N,
          timerActive: g.timerRef.current !== null,
          gainConnected: g.gainRef.current !== null,
          activeNodes: g.activeNodesRef.current.size,
          activeSynthVoices: g.activeSynthVoicesRef.current.size,
          cacheSize: g.cacheRef.current.size,
          stopReason: W,
          detail: { nexusActive: t, reason: W }
        }),
          Fn(g.trafficRef?.current, {
            subsystem: "root-follow",
            kind: "gate-close",
            audioNowSec: G?.currentTime ?? null,
            detail: {
              nexusActive: t,
              rootFollowLoopActive: n,
              playfieldCursorInside: M,
              rootFollowPreviewActive: gateView.current.preview,
              rootFollowPlayfieldInside: gateView.current.inside,
              effectivePlaybackGate: j,
              hasEntry: !!T,
              reason: W
            }
          }),
          j2({
            token: g.tokenRef.current,
            loopId: T?.id ?? null,
            audioNowSec: G?.currentTime ?? null,
            stage: "gate-close"
          }),
          (g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
          (g.lifecycleProbeRef.current = Bb()),
          (B.current.holdUntilSec = 0),
          (B.current.heldPressure = 0),
          T1(E.current),
          Sp(g),
          Db({
            refs: g,
            activeRequested: n,
            gateOpen: !1,
            selectedRootFollowLoop: T,
            selectedRootFollowLoopConfig: _,
            granulationMode: l,
            volume: s,
            currentRootHz: null,
            stage: "gate-close"
          }));
        return;
      }
      let V = !1;
      g.tokenRef.current += 1;
      const U = g.tokenRef.current;
      const __p7389FastReconnect = (hz, origin = "space-release") => {
        if (V || g.tokenRef.current !== U || !H || G.state !== "running") return false;
        const snapped = __XenBassGrid.quantizeRFL(hz);
        const anchor =
          E.current.sessionAnchorHz ??
          (Number.isFinite(_?.rootHz) ? _.rootHz : _?.synthPattern?.baseHz);
        return __xenP7389FastReconnectSynth({
          ctx: G,
          refs: g,
          targetHz: snapped,
          anchorHz: anchor,
          timeConstantSec: origin === "keyboard" ? 0.009 : 0.006
        });
      };
      g.__xenP7389FastReconnect = __p7389FastReconnect;
      ((F.current = !1),
        (L.current = !1),
        (B.current.holdUntilSec = 0),
        (B.current.heldPressure = 0));
      const __rasterPolicy = __f442RFLRasterPolicy(
        { every: d, cycleDiv: p, counterDiv: d, clockMode: f, pattern: b },
        __rasterMuted
      );
      const H = _?.sourceKind === "synth" && _.renderMode === "direct" && !!_.synthPattern;
      (_ge({
        token: U,
        loopId: T.id,
        loopName: T.name ?? null,
        sourceKind: _?.sourceKind ?? null,
        renderMode: _?.renderMode ?? null,
        audioNowSec: G.currentTime,
        rootHz: R()
      }),
        (g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
        (g.lifecycleProbeRef.current = Bb()),
        Ys({
          stage: "gate-open",
          audioNowSec: G.currentTime,
          token: U,
          entry: T,
          entryConfig: _,
          rootFollowLoopActive: n,
          rootFollowPreviewActive: gateView.current.preview,
          rootFollowPlayfieldInside: gateView.current.inside,
          effectivePlaybackGate: !0,
          selectedEntryExists: !0,
          timerActive: g.timerRef.current !== null,
          gainConnected: g.gainRef.current !== null,
          activeNodes: g.activeNodesRef.current.size,
          activeSynthVoices: g.activeSynthVoicesRef.current.size,
          cacheSize: g.cacheRef.current.size,
          detail: { rootHz: R() }
        }),
        Fn(g.trafficRef?.current, {
          subsystem: "root-follow",
          kind: "gate-open",
          audioNowSec: G.currentTime,
          detail: {
            loopId: T.id,
            sourceKind: _?.sourceKind ?? null,
            renderMode: _?.renderMode ?? null,
            rootFollowPreviewActive: gateView.current.preview,
            rootFollowPlayfieldInside: gateView.current.inside
          }
        }),
        Db({
          refs: g,
          activeRequested: n,
          gateOpen: !0,
          selectedRootFollowLoop: T,
          selectedRootFollowLoopConfig: _,
          granulationMode: l,
          volume: s,
          currentRootHz: R(),
          stage: "gate-open"
        }));
      let q = null,
        K = !1;
      const Y = async () => {
          if (H && _?.synthPattern) return (q || (q = $V(G, _, g)), q);
          let X = g.cacheRef.current.get(T.id);
          if (X) {
            g.cacheRef.current.delete(T.id);
            g.cacheRef.current.set(T.id, X);
          }
          if (!X) {
            const blob = __materialAudioBlob(T, "root-follow-decode");
            if (V || g.tokenRef.current !== U || G.state === "closed") return null;
            X = globalThis.__XenAudioDecode?.decode
              ? await globalThis.__XenAudioDecode.decode(blob, {
                  ctx: G,
                  name: T.name || "",
                  type: blob.type || ""
                })
              : await G.decodeAudioData(await blob.arrayBuffer());
            if (V || g.tokenRef.current !== U || G.state === "closed") return null;
            typeof __xenBoundAudioBufferCache === "function"
              ? __xenBoundAudioBufferCache(g.cacheRef.current, T.id, X)
              : g.cacheRef.current.set(T.id, X);
          }
          if (!K) {
            K = !0;
            const Q = __rasterPolicy;
            Eye({
              ctx: G,
              entry: T,
              refs: g,
              dynamicRefs: O.current,
              rootFollowPolicy: I,
              impulseRasterActive: !X0(Q)
            });
          }
          return X;
        },
        J = () => {
          if (g.gainRef.current) {
            __f49SetRFLVolume(g, G, O.current.volumeRef.current);
          } else {
            const X = G.createGain(),
              Q = Math.max(0, O.current.volumeRef.current); // Only playfield entry defers the fade; quick preview keeps its legacy contour.
            const cursorEntry = gateView.current.inside && !gateView.current.preview;
            if (cursorEntry) {
              X.gain.setValueAtTime(0, G.currentTime);
              X.__f49BoundaryPending = true;
            } else {
              X.gain.setValueAtTime(1e-4, G.currentTime);
              X.gain.linearRampToValueAtTime(Q, G.currentTime + 0.075);
            }
            X.__f49VolumeTarget = Q;
            const dc = G.createBiquadFilter();
            dc.type = "highpass";
            dc.frequency.value = 3;
            dc.Q.value = 0.5;
            X.__f49DCGuard = dc;
            X.connect(dc);
            const __rflBus = O.current.getRhythmBusRef.current(G);
            dc.connect(__XenPan.route(G, "rootFollow", __rflBus));
            O.current.ensureMyzelPostFxRouterRef.current(G);
            const ne = O.current.getForgeSendRef.current();
            /* PAN-BAL-02: forge send taps the single RFL chain */ (ne &&
              __XenPan.tap(G, "rootFollow", __rflBus, dc, ne),
              (g.gainRef.current = X));
          }
        },
        Z = (X, Q) => {
          const ne = __XenBassGrid.quantizeRFL(O.current.getCurrentRootHzRef.current());
          return ghe({
            liveValue: ne,
            nowSec: G.currentTime,
            anchorSec: X,
            bpm: o,
            pressureBias: Q,
            policy: I?.quantization,
            state: {
              get value() {
                return E.current.quantizedRootHz;
              },
              set value(ie) {
                E.current.quantizedRootHz = ie;
              },
              get lastAcceptedTimeSec() {
                return E.current.quantizedRootAcceptSec;
              },
              set lastAcceptedTimeSec(ie) {
                E.current.quantizedRootAcceptSec = ie;
              }
            }
          });
        },
        te = async () => {
          if ((await Y(), V || g.tokenRef.current !== U)) return;
          (F.current ||
            ((F.current = !0),
            Ys({
              stage: "scheduler-first-tick",
              audioNowSec: G.currentTime,
              token: U,
              entry: T,
              entryConfig: _,
              rootFollowLoopActive: n,
              rootFollowPreviewActive: gateView.current.preview,
              rootFollowPlayfieldInside: gateView.current.inside,
              effectivePlaybackGate: !0,
              selectedEntryExists: !0,
              timerActive: g.timerRef.current !== null,
              gainConnected: g.gainRef.current !== null,
              activeNodes: g.activeNodesRef.current.size,
              activeSynthVoices: g.activeSynthVoicesRef.current.size,
              cacheSize: g.cacheRef.current.size
            })),
            __f49AllowRFLProbe(g, G, "scheduler-tick") &&
              Fn(g.trafficRef?.current, {
                subsystem: "root-follow",
                kind: "scheduler-tick",
                audioNowSec: G.currentTime,
                detail: {
                  token: U,
                  activeNodes: g.activeNodesRef.current.size,
                  activeSynthVoices: g.activeSynthVoicesRef.current.size
                }
              }),
            Db({
              refs: g,
              activeRequested: n,
              gateOpen: !0,
              selectedRootFollowLoop: T,
              selectedRootFollowLoopConfig: _,
              granulationMode: O.current.granulationModeRef.current,
              volume: O.current.volumeRef.current,
              currentRootHz: __XenBassGrid.quantizeRFL(O.current.getCurrentRootHzRef.current()),
              stage: "scheduler-tick"
            }),
            J());
          const X = nV(o);
          __XenAttackLanes.phaseRfl(E.current, G.currentTime, X, o);
          const Q = E.current.transportAnchor,
            ne = __f442RFLBaseSettings(
              g,
              O.current.granularSettingsRef.current,
              O.current.granulationModeRef.current
            ),
            ee = Math.max(0.001, ne.stepMs / 1e3),
            ie = L.current ? 0 : 0.024,
            de = Math.max(G.currentTime + Math.max(H ? 0.018 : ne.startLeadMs / 1e3, ie), Q);
          (!Number.isFinite(E.current.nextSliceStart ?? NaN) ||
            E.current.nextSliceStart === null) &&
            (E.current.nextSliceStart = H
              ? de
              : rs({ transportAnchor: Q, stepSec: ee, earliestStart: de }));
          // ATT may advance a slice before the present; never burst missed fragments.
          if (E.current.nextSliceStart < G.currentTime + 0.018)
            E.current.nextSliceStart = H
              ? Math.max(G.currentTime + 0.018, Q)
              : rs({ transportAnchor: Q, stepSec: ee, earliestStart: G.currentTime + 0.018 });
          const oe = __rasterPolicy;
          if (EG(oe)) {
            __XenRflLivePhase.clear(U);
            (g.timerRef.current !== null &&
              (window.clearTimeout(g.timerRef.current), (g.timerRef.current = null)),
              Sp(g),
              T1(E.current),
              Ys({
                stage: "impulse-raster-all-muted",
                audioNowSec: G.currentTime,
                token: U,
                entry: T,
                entryConfig: _,
                rootFollowLoopActive: n,
                rootFollowPreviewActive: gateView.current.preview,
                rootFollowPlayfieldInside: gateView.current.inside,
                effectivePlaybackGate: !0,
                selectedEntryExists: !0,
                timerActive: g.timerRef.current !== null,
                gainConnected: g.gainRef.current !== null,
                activeNodes: g.activeNodesRef.current.size,
                activeSynthVoices: g.activeSynthVoicesRef.current.size,
                cacheSize: g.cacheRef.current.size,
                stopReason: "impulse-raster-all-muted",
                detail: { counterDiv: oe.counterDiv, cycleDiv: oe.cycleDiv, activeSegments: 0 }
              }),
              __f49AllowRFLProbe(g, G, "scheduler-tick") &&
                Fn(g.trafficRef?.current, {
                  subsystem: "root-follow",
                  kind: "scheduler-tick",
                  audioNowSec: G.currentTime,
                  detail: {
                    token: U,
                    reason: "impulse-grid-all-muted-idle",
                    counterDiv: oe.counterDiv,
                    cycleDiv: oe.cycleDiv,
                    activeSegments: 0
                  }
                }));
            return;
          }
          const ue = X0(oe),
            fe = Lfe(T, i, o),
            __rflRawBars =
              H && _?.synthPattern
                ? Math.max(1, _.synthPattern.bars)
                : Number.isFinite(T?.bars) && T.bars > 0
                  ? T.bars
                  : 1,
            __rflCycleDur =
              H && _?.synthPattern
                ? Math.max(
                    0.25,
                    ((__rflRawBars * Math.max(1, _.synthPattern.beatsPerBar) * 60) /
                      Math.max(40, o || 108)) *
                      tV(i)
                  )
                : fe;
          __XenRflLivePhase.update({
            token: U,
            ctx: G,
            anchorSec: Q,
            durationSec: __rflCycleDur,
            bars: __rflRawBars * tV(i),
            rawBars: __rflRawBars,
            bpm: o,
            entryId: T.id
          });
          const he = ile({
              candidateStartSec: E.current.nextSliceStart,
              transportAnchorSec: Q,
              cycleDurationSec: fe,
              policy: oe
            }),
            re = lle({ decision: he, policy: oe, cycleDurationSec: fe });
          if (
            ((E.current.globalSlotCounter = he.globalSlot),
            ue ||
              (__f49AllowRFLProbe(g, G, "scheduler-tick") &&
                Fn(g.trafficRef?.current, {
                  subsystem: "root-follow",
                  kind: "scheduler-tick",
                  audioNowSec: G.currentTime,
                  detail: {
                    token: U,
                    impulseRasterSlot: he.audible
                      ? "impulse-raster-slot-audible"
                      : "impulse-raster-slot-muted",
                    globalSlot: he.globalSlot,
                    counterDiv: oe.counterDiv,
                    cycleDiv: oe.cycleDiv,
                    beatBasisDiv: oe.cycleDiv,
                    rootFollowTaktRatioDiv: oe.counterDiv,
                    cycleSlotIndex: he.cycleSlotIndex,
                    counterIndex: he.counterIndex,
                    patternIndex: he.patternIndex,
                    counterPattern: oe.pattern,
                    rootFollowTaktPattern: oe.pattern,
                    slotStartSec: he.slotStartSec,
                    slotEndSec: he.slotEndSec,
                    slotDurSec: he.slotDurationSec,
                    rootFollowWindowStartSec: he.rootFollowWindowStartSec,
                    rootFollowWindowEndSec: he.rootFollowWindowEndSec,
                    rootFollowWindowDurSec: he.rootFollowWindowDurationSec,
                    impulseRasterClockMode: oe.clockMode,
                    fragmentTimeCompression:
                      re && re.clockMode === "fragment-compress"
                        ? {
                            sourceCycleDurSec: re.cycleDurationSec,
                            renderFragmentDurSec: re.slotDurationSec,
                            speedFactor: re.cycleDurationSec / Math.max(0.001, re.slotDurationSec)
                          }
                        : null,
                    mutePatternWindow:
                      re && re.clockMode === "mute-pattern"
                        ? {
                            sourceCycleDurSec: re.cycleDurationSec,
                            rootFollowWindowDurSec: re.rootFollowWindowDurationSec,
                            speedFactor:
                              re.cycleDurationSec / Math.max(0.001, re.rootFollowWindowDurationSec),
                            interpretation: "whole-root-follow-window-muted-by-segments"
                          }
                        : null,
                    clockSource:
                      oe.clockMode === "mute-pattern"
                        ? "timeline-derived-root-follow-window-mute-pattern"
                        : "timeline-derived-slot-fragment-compression"
                  }
                })),
            !he.audible)
          ) {
            E.current.nextSliceStart = Math.max(E.current.nextSliceStart, he.slotEndSec);
            const xe = Math.max(
              8,
              Math.min(250, (E.current.nextSliceStart - G.currentTime - 0.06) * 1e3)
            );
            g.timerRef.current = window.setTimeout(() => {
              te().catch((Be) => {
                V ||
                  g.tokenRef.current !== U ||
                  (console.error("[root-follow] scheduler", Be), Sp(g));
              });
            }, xe);
            return;
          }
          const le = k?.() ?? 0,
            Ae = _be({ pressureBias: le, currentTimeSec: G.currentTime, state: B.current }),
            ce = Z(Q, Ae),
            ge = ce.value,
            Ce = { ...O.current, getCurrentRootHzRef: { current: () => ge } };
          (zge({
            token: U,
            loopId: T.id,
            audioNowSec: G.currentTime,
            rootHz: ge,
            transportAnchorSec: Q,
            attackAppliedSec: E.current.__xenAttackAppliedSec ?? 0,
            nextSliceStartSec: E.current.nextSliceStart,
            stage: ce.decision.active ? "scheduler-tick-quantized-fallback" : "scheduler-tick"
          }),
            (g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
            (g.lifecycleProbeRef.current = Bb()));
          const Re = E.current.nextSliceStart,
            se =
              H && _
                ? await MW({
                    ctx: G,
                    entry: T,
                    entryConfig: _,
                    rootFollowLoopTimeMode: i,
                    quantizeBpm: o,
                    refs: g,
                    dynamicRefs: Ce,
                    transportAnchor: Q,
                    nextSliceStart: E.current.nextSliceStart,
                    sessionAnchorHz: E.current.sessionAnchorHz,
                    rootFollowPolicy: I,
                    audioPressureBias: Ae
                  })
                : await Fye({
                    ctx: G,
                    entry: T,
                    quantizeBpm: o,
                    rootFollowLoopTimeMode: i,
                    refs: g,
                    dynamicRefs: Ce,
                    transportAnchor: Q,
                    nextSliceStart: E.current.nextSliceStart,
                    sessionAnchorHz: E.current.sessionAnchorHz,
                    materialSmoothedRootHz: E.current.materialSmoothedRootHz,
                    rootFollowPolicy: I,
                    audioPressureBias: Ae,
                    impulseRasterWindow: re
                  });
          if (!(V || g.tokenRef.current !== U)) {
            if (!L.current) {
              __f49ArmRFLBoundaryAttack(g, G, Re);
              L.current = !0;
              const xe = (Re - G.currentTime) * 1e3;
              Ys({
                stage: "first-render-window",
                audioNowSec: G.currentTime,
                token: U,
                entry: T,
                entryConfig: _,
                rootFollowLoopActive: n,
                rootFollowPreviewActive: gateView.current.preview,
                rootFollowPlayfieldInside: gateView.current.inside,
                effectivePlaybackGate: !0,
                selectedEntryExists: !0,
                timerActive: g.timerRef.current !== null,
                gainConnected: g.gainRef.current !== null,
                activeNodes: g.activeNodesRef.current.size,
                activeSynthVoices: g.activeSynthVoicesRef.current.size,
                cacheSize: g.cacheRef.current.size,
                coldStartLeadMs: xe,
                detail: {
                  renderWindowStartSec: Re,
                  restartLeadFloorMs: 24,
                  delayMs: se.delayMs,
                  synthDirect: H,
                  qualityMode: H ? "synth-direct" : ne.qualityMode
                }
              });
            }
            if (
              ((E.current.nextSliceStart = se.nextSliceStart),
              (E.current.sessionAnchorHz = se.sessionAnchorHz),
              "materialSmoothedRootHz" in se)
            ) {
              const xe = se.materialSmoothedRootHz;
              E.current.materialSmoothedRootHz =
                typeof xe == "number" && Number.isFinite(xe) ? xe : null;
            }
            (Db({
              refs: g,
              activeRequested: n,
              gateOpen: !0,
              selectedRootFollowLoop: T,
              selectedRootFollowLoopConfig: _,
              granulationMode: O.current.granulationModeRef.current,
              volume: O.current.volumeRef.current,
              currentRootHz: ge,
              stage: H
                ? "synth-window"
                : ne.qualityMode === "fragment"
                  ? "material-grain-window"
                  : "material-flow-window"
            }),
              (g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
              (g.lifecycleProbeRef.current = Bb()),
              (g.timerRef.current = window.setTimeout(
                () => {
                  te().catch((xe) => {
                    V ||
                      g.tokenRef.current !== U ||
                      (console.error("[root-follow] scheduler", xe), Sp(g));
                  });
                },
                ue
                  ? se.delayMs
                  : Math.max(8, Math.min(se.delayMs, (he.slotEndSec - G.currentTime - 0.06) * 1e3))
              )));
          }
        };
      return (
        te().catch((X) => {
          V ||
            g.tokenRef.current !== U ||
            (__XenRflLivePhase.clear(U),
            console.error("[xensonar][root-follow-loop]", X),
            Ys({
              stage: "scheduler-error",
              audioNowSec: G.currentTime,
              token: U,
              entry: T,
              entryConfig: _,
              rootFollowLoopActive: n,
              rootFollowPreviewActive: gateView.current.preview,
              rootFollowPlayfieldInside: gateView.current.inside,
              effectivePlaybackGate: !0,
              selectedEntryExists: !0,
              timerActive: g.timerRef.current !== null,
              gainConnected: g.gainRef.current !== null,
              activeNodes: g.activeNodesRef.current.size,
              activeSynthVoices: g.activeSynthVoicesRef.current.size,
              cacheSize: g.cacheRef.current.size,
              stopReason: "scheduler-error",
              detail: {
                message: X instanceof Error ? X.message : String(X),
                name: X?.name ?? "Error",
                code: X?.code ?? null,
                stage: X?.stage ?? "root-follow-schedule",
                materialId: T.id
              }
            }),
            j2({ token: U, loopId: T.id, audioNowSec: G.currentTime, stage: "scheduler-error" }),
            (B.current.holdUntilSec = 0),
            (B.current.heldPressure = 0),
            T1(E.current),
            Sp(g));
        }),
        () => {
          V = !0;
          __XenRflLivePhase.clear(U);
          if (g.__xenP7389FastReconnect === __p7389FastReconnect) delete g.__xenP7389FastReconnect;
          ((g.tokenRef.current += 1),
            Ys({
              stage: "cleanup",
              audioNowSec: G.currentTime,
              token: U,
              entry: T,
              entryConfig: _,
              rootFollowLoopActive: n,
              rootFollowPreviewActive: gateView.current.preview,
              rootFollowPlayfieldInside: gateView.current.inside,
              effectivePlaybackGate: M,
              selectedEntryExists: !0,
              timerActive: g.timerRef.current !== null,
              gainConnected: g.gainRef.current !== null,
              activeNodes: g.activeNodesRef.current.size,
              activeSynthVoices: g.activeSynthVoicesRef.current.size,
              cacheSize: g.cacheRef.current.size,
              stopReason: "cleanup-token-replaced"
            }),
            Fn(g.trafficRef?.current, {
              subsystem: "root-follow",
              kind: "stop-cleanup",
              audioNowSec: G.currentTime,
              detail: { loopId: T.id, token: U }
            }),
            j2({ token: U, loopId: T.id, audioNowSec: G.currentTime, stage: "cleanup" }),
            (g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
            (g.lifecycleProbeRef.current = Bb()),
            (B.current.holdUntilSec = 0),
            (B.current.heldPressure = 0),
            T1(E.current),
            Sp(g),
            Db({
              refs: g,
              activeRequested: n,
              gateOpen: !1,
              selectedRootFollowLoop: T,
              selectedRootFollowLoopConfig: _,
              granulationMode: l,
              volume: s,
              currentRootHz: null,
              stage: "cleanup"
            }));
        }
      );
    }, [e, t, n, r, a, o, i, d, p, f, b, __rasterMuted, M, k, I]));
}
function mSe(e) {
  const t = Number.isFinite(e.minHz ?? NaN) ? Number(e.minHz) : 27.5,
    n = Number.isFinite(e.maxHz ?? NaN) ? Number(e.maxHz) : 3520;
  return Me(e.freqFromY(e.cursorY), t, n);
}
function pSe({ getCursorY: e, freqFromY: t, minHz: n = 27.5, maxHz: r = 3520 }) {
  return () => mSe({ cursorY: e(), freqFromY: t, minHz: n, maxHz: r });
}
function hSe() {
  const e = P.useRef({ inside: !1 }),
    [t, n] = P.useState(!1),
    r = P.useCallback((a) => {
      e.current.inside !== a &&
        ((e.current.inside = a),
        __XenRFLPitchReentryProbe.event("rfl-playfield-gate", { inside: a }),
        Ys({
          stage: "playfield-gate-change",
          rootFollowPlayfieldInside: a,
          effectivePlaybackGate: a,
          detail: { source: "useRootFollowPlayfieldGateBoundary" }
        }),
        n(a));
    }, []);
  return { rootFollowPlayfieldInside: t, setRootFollowPlayfieldInsideGate: r };
}
function fSe({
  audioCtx: e,
  nexusActive: t,
  rootFollowLoopActive: n,
  selectedRootFollowLoop: r,
  selectedRootFollowLoopConfig: a,
  quantizeBpm: o,
  rootFollowLoopTimeMode: i,
  rootFollowLoopVolume: s,
  rootFollowLoopGranulationMode: l,
  rootFollowGranularSettings: c,
  rootFollowImpulsRasterEvery: d,
  rootFollowImpulsRasterCycleDiv: p,
  rootFollowImpulsRasterClockMode: f,
  rootFollowImpulsRasterPattern: b,
  rootFollowImpulsRasterMuted: __rasterMuted = false,
  refs: g,
  trafficRef: y,
  getRhythmBus: x,
  rootFollowPreviewActive: A,
  rootFollowPlayfieldInside: M,
  playfieldCursorInside: v,
  ensureMyzelPostFxRouter: w,
  getForgeSend: R,
  getCurrentRootHz: k,
  getAudioPressureBias: I,
  rootFollowPolicy: E
}) {
  (P.useEffect(() => {
    PV();
  }, []),
    dSe({
      audioCtx: e,
      nexusActive: t,
      rootFollowLoopActive: n,
      selectedRootFollowLoop: r,
      selectedRootFollowLoopConfig: a,
      quantizeBpm: o,
      rootFollowLoopTimeMode: i,
      rootFollowLoopVolume: s,
      rootFollowLoopGranulationMode: l,
      rootFollowGranularSettings: c,
      rootFollowImpulsRasterEvery: d,
      rootFollowImpulsRasterCycleDiv: p,
      rootFollowImpulsRasterClockMode: f,
      rootFollowImpulsRasterPattern: b,
      rootFollowImpulsRasterMuted: __rasterMuted,
      refs: {
        cacheRef: g.cacheRef,
        gainRef: g.gainRef,
        tokenRef: g.tokenRef,
        timerRef: g.timerRef,
        activeNodesRef: g.activeNodesRef,
        activeSynthVoicesRef: g.activeSynthVoicesRef,
        trafficRef: y
      },
      getRhythmBus: x,
      rootFollowPreviewActive: A,
      rootFollowPlayfieldInside: M,
      playfieldCursorInside: v,
      ensureMyzelPostFxRouter: w,
      getForgeSend: R,
      getCurrentRootHz: k,
      getAudioPressureBias: I,
      rootFollowPolicy: E
    }));
}
function gSe(e) {
  return null;
}
function bSe(e, t) {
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
  const t = e;
  return !t || typeof t.closest != "function"
    ? !1
    : !!t.closest(
        '[data-wheel-allow-scroll="true"], [data-xensonar-scroll-island], [data-spectralforge-scroll-root="true"], .overflow-y-auto, .overflow-auto, .overflow-y-scroll, .overflow-scroll'
      );
}
function wSe(e, t, n) {
  const r = e.key.toLowerCase();
  ((e.key === "ArrowLeft" || r === "a") && (n.left = t),
    (e.key === "ArrowRight" || r === "d") && (n.right = t),
    e.code === "Space" && ((n.shoot = t), t && e.preventDefault()));
}
function RSe(e) {
  const t = e.toLowerCase();
  return kT.includes(t) || t === "#" || t === "'" || t === "ö" || t === "ä" || t === "ü";
}
function CSe(e, t) {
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
function PSe(e) {
  return MSe(e);
}
function Y3(e, t, n) {
  wSe(e, t, n);
}
function ISe(e, t) {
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
function WSe(e, t) {
  const n = Zd(e);
  return [...new Set(t.map((r) => ((r % n) + n) % n))].sort((r, a) => r - a);
}
function CW(e, t) {
  const n = Zd(e);
  return ((t % n) + n) % n;
}
function qSe(e, t) {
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
  USe = (e) => {
    const t = (e.manualGridMutedSteps ?? []).join(","),
      n = (e.manualGridStepOffsets ?? [])
        .map((r, a) => (r ? `${a}:${r}` : ""))
        .filter(Boolean)
        .join(",");
    return `${e.gridTuning}|${e.gridBase.toFixed(6)}|m:${t}|o:${n}`;
  },
  KSe = (e) => {
    const t = Ep.get(e);
    return t ? (Ep.delete(e), Ep.set(e, t), t) : null;
  },
  Q2 = (e, t) => {
    if ((Ep.set(e, t), Ep.size > QSe)) {
      const n = Ep.keys().next().value;
      n && Ep.delete(n);
    }
    return t;
  };
function $Se(e) {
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
            : (c?.family.toUpperCase() ?? "Raster"),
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
const xa = (e, t, n) => Math.min(n, Math.max(t, e)),
  My = (e) => {
    const t = Math.max(0, Math.floor(e / 1e3)),
      n = Math.floor(t / 60),
      r = t % 60;
    return `${n}:${r.toString().padStart(2, "0")}`;
  },
  J3 = (e, t) => {
    const n = xa(e, 0, 1);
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
function ZSe(e, t = Date.now(), n = Math.random().toString(36).slice(2, 7)) {
  return `side-pulse-${e}-${t}-${n}`;
}
function eve(e, t, n = performance.now()) {
  const r = Me(Math.round(n - e), 0, Oy);
  return { id: `marker-${r}-${t + 1}`, timeMs: r, perfMs: n, epochMs: Date.now(), usedInCrop: !1 };
}
function tve(e, t, n) {
  const r = n === "logo" ? " · Logo" : n === "side" ? " · Rand" : "";
  return `Marker M${e} @ ${My(t)}${r}`;
}
function nve(e) {
  const t = JSe();
  (e((n) => [...n, { id: t }]),
    window.setTimeout(() => {
      e((n) => n.filter((r) => r.id !== t));
    }, 1200));
}
function e8(e, t) {
  const n = ZSe(e);
  (t((r) => [...r, { id: n, side: e }]),
    window.setTimeout(() => {
      t((r) => r.filter((a) => a.id !== n));
    }, 1200));
}
function rve(e) {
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
const $A = (e, t, n) => Math.min(n, Math.max(t, e)),
  ave = (e, t = 1400) => {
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
      i.push($A(d, 0, 1));
    }
    return i;
  },
  ove = (e, t, n) => {
    const r = Math.round(e.duration * 1e3),
      a = $A(Math.floor((t / 1e3) * e.sampleRate), 0, e.length),
      o = $A(Math.ceil((n / 1e3) * e.sampleRate), 0, e.length),
      i = Math.min(a, o),
      s = Math.max(a, o),
      l = Math.max(i + 1, s),
      c = e.getChannelData(0),
      d = e.numberOfChannels > 1 ? e.getChannelData(1) : c;
    return {
      left: c.slice(i, l),
      right: d.slice(i, l),
      durationMs: $A(Math.round(((l - i) / e.sampleRate) * 1e3), 0, r)
    };
  };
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
function PW(e) {
  return e === "without_drums" ? "without drums" : "with drums";
}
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
function mve(e, t = performance.now()) {
  return Me(Math.round(t - e), 0, Oy);
}
function pve(e) {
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
function hve(e) {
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
async function fve(e) {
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
  let captureCandidate = null;
  let capturedBpm = null;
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
    let F,
      E = "audio/wav",
      longSink = null;
    const createDiskSink = async (sampleRate) => {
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
          onSpilloverError: (err) => {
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
      (F.onerror = (event) => {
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
function t8(e) {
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
function U2(e, t, n) {
  return { startMs: Math.round(Math.min(e, t) * n), endMs: Math.round(Math.max(e, t) * n) };
}
function gve(e) {
  return Math.abs(e.endMs - e.startMs);
}
function bve(e, t, n) {
  return n(Math.round(e * t), 0, t);
}
const yve = (e, t, n) => Math.min(n, Math.max(t, e));
function IW(e, t) {
  return e ? Math.round(e.duration * 1e3) : t;
}
function K2(e, t) {
  if (!e) return 0;
  const n = e.getBoundingClientRect();
  return n.width ? yve((t - n.left) / n.width, 0, 1) : 0;
}
function EW(e, t) {
  return e.map((n) =>
    n.timeMs >= t.startMs && n.timeMs <= t.endMs ? { ...n, usedInCrop: !0 } : n
  );
}
