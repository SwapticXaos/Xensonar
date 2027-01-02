/**
 * Root-Follow Loop (RFL): plays one scheduler tick of a material loop, and starts, retunes and ends the notes of a synth loop.
 * Which piece of the loop sounds when is decided in src/ts/runtime/rootFollowMaterial.ts (TS-MOD-35).
 */

const RFL_NODE_CLEANUP_MS = 1200;

/** A cycle below 25 ms cannot be played. Says so once per loop and clock, then lets the scheduler wait. */
function warnRflCycleTooShort(/** @type {import('../ts/live/rootFollowLoop').RootFollowRefs} */ refs, detail) {
  const key = [refs.tokenRef.current, ...Object.values(detail)].join("|");
  if (refs.__xenFMB04LastUnsupported === key) return;
  refs.__xenFMB04LastUnsupported = key;
  console.warn("[xensonar][fractional-root-follow] Cannot play cycle below 25ms:", detail);
}

/** @returns {Promise<import('../ts/live/rootFollowLoop').RootFollowWindowResult>} */
async function renderRflMaterial(/** @type {import('../ts/live/rootFollowLoop').MaterialWindow} */ e) {
  const { ctx, entry, quantizeBpm, refs, dynamicRefs } = e;
  const { nextWindowTime, planMaterialRun, clampRootHz } = __XenTs_rootFollowMaterial;
  const { MIN_CYCLE_SEC, requestedCycleSec, resolveMaterialClock } = __XenTs_rootFollowMaterial;
  let { nextSliceStart, sessionAnchorHz, materialSmoothedRootHz = null } = e;
  const waitFor = (/** @type {number} */ delayMs) => ({ nextSliceStart, sessionAnchorHz, materialSmoothedRootHz, delayMs });
  const buffer = refs.cacheRef.current.get(entry.id);
  const bus = refs.gainRef.current;
  if (!buffer || !bus) return waitFor(16);

  // A material of less than one bar keeps its short cycle; whole bars never go below a quarter second.
  const barSec = (60 / Math.max(40, quantizeBpm || 108)) * 4;
  const fractionalBars = Number.isFinite(entry.bars) && /** @type {number} */ (entry.bars) > 0 && /** @type {number} */ (entry.bars) < 1;
  const cycleSec = fractionalBars
    ? barSec * /** @type {number} */ (entry.bars) * tV(e.rootFollowLoopTimeMode)
    : Math.max(0.25, barSec * Hw(entry, e.rootFollowLoopTimeMode));
  const slot = e.impulseRasterWindow && !e.impulseRasterWindow.bypass ? e.impulseRasterWindow : null;
  if (fractionalBars && !(Math.min(cycleSec, requestedCycleSec(cycleSec, slot)) >= MIN_CYCLE_SEC)) {
    warnRflCycleTooShort(refs, {
      entryId: entry.id,
      materialBars: entry.bars,
      baseDurationSec: cycleSec,
      effectiveDurationSec: requestedCycleSec(cycleSec, slot),
      bpm: quantizeBpm,
      timeMode: e.rootFollowLoopTimeMode
    });
    return waitFor(250);
  }

  const clock = resolveMaterialClock(cycleSec, e.transportAnchor, slot);
  const loopStartSec = Math.max(0, Math.min(buffer.duration - 0.01, entry.loopStartSec ?? 0));
  const loopEndSec = Math.max(loopStartSec + 0.01, Math.min(buffer.duration, entry.loopEndSec ?? buffer.duration));
  const material = __f442RFLMaterialSettings(
    refs,
    dynamicRefs.granularSettingsRef.current,
    dynamicRefs.granulationModeRef.current,
    densityUnderLoad(e.audioPressureBias ?? 0)
  );
  // FMB04: cycles below a quarter second are always cut into fragments; the worklet does not take them.
  const shortCycle = fractionalBars && clock.cycleSec < 0.25;
  const settings = shortCycle ? { ...material.settings, qualityMode: "fragment" } : material.settings;
  const tuning = shortCycle ? vG(settings) : material.tuning;
  const mode = settings.qualityMode === "fragment" ? "fragment" : "flowing";
  const liveRootHz = clampRootHz(__XenBassGrid.quantizeRFL(dynamicRefs.getCurrentRootHzRef.current()));
  const bed = rflBedFor(ctx, bus);
  bed.setLevel(dynamicRefs.volumeRef.current);

  const token = refs.tokenRef.current;
  const stepSec = settings.stepMs / 1000;
  const leadSec = Math.max(settings.startLeadMs, ctx._cid ? 45 : 0) / 1000;
  const firstWindowSec = nextWindowTime(nextSliceStart, ctx.currentTime, leadSec, stepSec, clock.anchorSec);
  const resident = await Nne({
    ctx,
    refs,
    buffer,
    entryId: entry.id,
    destination: bed.input,
    eligible: (settings.qualityMode === "base" || settings.qualityMode === "fragment") && !slot && !shortCycle,
    firstWindowSec,
    program: {
      warp: __XenLiveTempo.warpSpec(clock.anchorSec, /** @type {number} */ (quantizeBpm)),
      mode: settings.qualityMode,
      transportAnchorSec: clock.anchorSec,
      desiredLoopDurationSec: clock.cycleSec,
      loopStartSec,
      loopEndSec,
      stepSec,
      windowSec: settings.windowMs / 1000,
      rawTargetHz: liveRootHz,
      entryRootHz: entry.rootHz ?? null,
      sessionAnchorHz,
      smoothedRootHz: materialSmoothedRootHz,
      tuning
    }
  });
  if (refs.tokenRef.current !== token || !refs.gainRef.current) return waitFor(20);
  if (resident.handled) {
    nextSliceStart = firstWindowSec;
    return waitFor(20);
  }
  if (resident.resume) ({ nextSliceStart, sessionAnchorHz, materialSmoothedRootHz } = { ...waitFor(0), ...resident.resume });

  const run = planMaterialRun({
    mode,
    nowSec: ctx.currentTime,
    plannedSec: nextSliceStart,
    clock,
    tempo: {
      gliding: __XenLiveTempo.mappedFor(quantizeBpm),
      elapsed: (timeSec) => __XenLiveTempo.warpElapsed(timeSec, clock.anchorSec, /** @type {number} */ (quantizeBpm)),
      timeAt: (elapsedSec) =>
        __XenLiveTempo.fromFollower(clock.anchorSec + elapsedSec, clock.anchorSec, /** @type {number} */ (quantizeBpm))
    },
    loopStartSec,
    loopEndSec,
    settings,
    raster: !!slot,
    liveRootHz,
    entryRootHz: entry.rootHz ?? null,
    sessionAnchorHz,
    smoothedRootHz: materialSmoothedRootHz,
    rateFor: (targetHz, anchorHz) => UF({ targetHz, anchorHz }).elasticRate
  });
  const registerNode = Nbe({ refs, getCleanupDelayMs: () => RFL_NODE_CLEANUP_MS });
  const registerGrain = eW({ refs, getCleanupDelayMs: () => RFL_NODE_CLEANUP_MS });
  for (const slice of run.slices)
    c6({
      ctx,
      destination: bed.input,
      buffer,
      plan: XP({
        buffer,
        sourceEndSec: loopEndSec,
        currentTime: ctx.currentTime,
        noteStart: slice.startSec,
        noteEnd: slice.endSec,
        nominalDur: slice.durationSec,
        safeOffsetSec: slice.offsetSec,
        sliceDurationSec: slice.lengthSec,
        playbackRate: slice.rate,
        quality: mode === "fragment" ? "fragment" : "base",
        tuning,
        minimumScheduleLeadSec: slice.minLeadSec
      }),
      noteEnd: slice.endSec,
      registerNode,
      registerGrain,
      pressureSource: "root-follow-material-grain"
    });
  return {
    nextSliceStart: run.nextWindowSec,
    sessionAnchorHz: run.sessionAnchorHz,
    materialSmoothedRootHz: run.smoothedRootHz,
    delayMs: run.delayMs
  };
}
const K3 = 0.005,
  pM = 1e-4,
  q2 = 0.0035;
function hM(e, t = pM) {
  const n = finiteOr(e, t);
  return Math.max(pM, n);
}
function Jp(/** @type {AudioContext} */ e, /** @type {number | import('../ts/core/units').AudioSeconds} */ t, /** @type {number} */ n) {
  const r = finiteOr(t, e.currentTime),
    a = Math.max(0, finiteOr(n, 0));
  return e.currentTime <= r + a;
}
function fW(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const { audioCtx: t } = e,
    n = finiteOr(e.intendedStartTime, t.currentTime),
    r = Math.max(0.001, finiteOr(e.minLeadSec ?? K3, K3)),
    a = t.currentTime,
    o = Math.max(n, a + r),
    i = Math.max(0, a - n),
    s = e.maxLatenessSec;
  return {
    isValid: s === void 0 || Jp(t, n, s),
    intendedStartTime: n,
    safeStartTime: o,
    latenessSec: i
  };
}
function sL(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const { param: t, audioCtx: n, intendedStartTime: r, peakValue: a } = e,
    o = hM(e.baseValue ?? pM),
    i = Math.max(0.001, finiteOr(e.attackDurationSec, q2)),
    s = Math.max(0.0015, finiteOr(e.minCatchUpRampSec ?? q2, q2)),
    l = fW({ audioCtx: n, intendedStartTime: r, minLeadSec: e.minLeadSec }),
    c = finiteOr(r, n.currentTime) + i,
    d = l.safeStartTime >= c,
    p = d ? l.safeStartTime + s : c;
  try {
    t.cancelScheduledValues(l.safeStartTime);
  } catch {}
  return (
    t.setValueAtTime(o, l.safeStartTime),
    t.linearRampToValueAtTime(hM(a), p),
    { ...l, actualPeakTime: p, attackDurationSec: i, usedCatchUpRamp: d }
  );
}
function lL(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const { param: t, audioCtx: n } = e,
    r = hM(e.baseValue ?? pM),
    a = hM(e.startValue ?? r),
    o = Math.max(0.004, finiteOr(e.releaseDurationSec, 0.02)),
    i = Math.max(
      finiteOr(e.releaseStartTime, n.currentTime),
      n.currentTime + Math.max(0.001, finiteOr(e.minLeadSec ?? 0.001, 0.001))
    ),
    s = i + o;
  return (t.setValueAtTime(a, i), t.exponentialRampToValueAtTime(r, s), s);
}
const Tye = 1.5,
  Lye = 0.002;
function Bye(/** @type {{ now: number; activeSynthVoices: Map<string, import('../ts/live/rootFollowLoop').PitchedVoice> }} */ e) {
  const { now: t, activeSynthVoices: n } = e;
  for (const [r, a] of n.entries()) a.endTime < t - 0.08 && n.delete(r);
}
function Dye(/** @type {{ now: number; ratio: number; activeSynthVoices: Map<string, import('../ts/live/rootFollowLoop').PitchedVoice>; timeConstantSec?: number }} */ e) {
  const { now: t, ratio: n, activeSynthVoices: r, timeConstantSec: __p7389RampTime = 0.026 } = e;
  r.forEach((a) => {
    if (
      a.endTime < t - 0.08 ||
      (Number.isFinite(a.noteStart ?? NaN) && t < Number(a.noteStart) - Lye)
    )
      return;
    const o = Number.isFinite(a.lastAppliedRatio ?? NaN) ? Number(a.lastAppliedRatio) : null;
    if (o !== null && Math.abs(1200 * Math.log2(Math.max(1e-4, n) / Math.max(1e-4, o))) < Tye)
      return;
    a.lastAppliedRatio = n;
    const i = Math.max(1e-4, a.baseTargetValue * n);
    a.frequencyTargets.forEach((/** @type {AudioParam} */ s) => {
      try {
        const l = s;
        (typeof l.cancelAndHoldAtTime == "function"
          ? l.cancelAndHoldAtTime(t)
          : s.cancelScheduledValues(t),
          s.setTargetAtTime(i, t, __p7389RampTime));
      } catch {
        try {
          s.setTargetAtTime(i, t, __p7389RampTime);
        } catch {}
      }
    });
  });
} /* P7.38.9: Space release retunes only active synth-direct RFL AudioParams.
   AudioParam automation preserves oscillator phase and never retriggers a voice.
   Material/granular RFL remains owned by its existing window scheduler. */
function __xenP7389FastReconnectSynth({ ctx, refs, targetHz, anchorHz, timeConstantSec = 0.006 }) {
  if (
    !ctx ||
    ctx.state !== "running" ||
    !refs?.gainRef?.current ||
    !Number.isFinite(targetHz) ||
    targetHz <= 0 ||
    !Number.isFinite(anchorHz) ||
    anchorHz <= 0
  )
    return false;
  const ratio = clampNum(targetHz / anchorHz, 0.125, 8);
  const voices = refs.activeSynthVoicesRef?.current;
  if (!voices) return false;
  Dye({ now: ctx.currentTime, ratio, activeSynthVoices: voices, timeConstantSec });
  return true;
}
function Nye(/** @type {Omit<import('../ts/live/rootFollowLoop').PitchedVoice, 'lastAppliedRatio'> & { activeSynthVoices: Map<string, import('../ts/live/rootFollowLoop').PitchedVoice>; lastAppliedRatio?: number | null }} */ e) {
  const {
    activeSynthVoices: t,
    id: n,
    endTime: r,
    baseTargetValue: a,
    frequencyTargets: o,
    localPitchCurve: i,
    noteStart: s,
    noteEnd: l,
    lastAppliedRatio: c = null
  } = e;
  t.set(n, {
    id: n,
    endTime: r,
    baseTargetValue: a,
    frequencyTargets: o,
    localPitchCurve: i,
    noteStart: s,
    noteEnd: l,
    lastAppliedRatio: c
  });
}
function Oye(/** @type {Xen.SoundRequest} */ e) {
  const {
      ctx: t,
      destination: n,
      registerNode: r,
      activeSynthVoices: a,
      voiceId: o,
      preset: i,
      noteStart: s,
      noteDuration: l,
      baseFrequency: c,
      targetFrequency: d,
      peak: p,
      attack: f,
      release: b,
      trackPan: g,
      localField: y = null
    } = e,
    x = Math.max(0.018, Math.min(0.12, l * 0.42 + f));
  if (!Jp(t, s, x)) {
    (ea("scheduled-tone-oscillator", "voice-rejected", 1), fr("safe-envelope-stale-dropped", 1));
    return;
  }
  const A = t.createGain(),
    M = t.createGain(),
    v = t.createStereoPanner(),
    w = sL({
      param: A.gain,
      audioCtx: t,
      intendedStartTime: s,
      attackDurationSec: f,
      peakValue: p
    });
  w.usedCatchUpRamp && fr("safe-envelope-catchup-ramped", 1);
  const R = w.safeStartTime,
    k = R + l,
    E =
      lL({
        param: A.gain,
        audioCtx: t,
        releaseStartTime: k,
        releaseDurationSec: b,
        startValue: p
      }) + 0.03;
  (v.pan.setValueAtTime(clampNum(g, -1, 1), R),
    M.gain.setValueAtTime(1, R),
    $F(M, Xne(y, "dynamic-fade"), R, l, E),
    e.compiledGainCurve?.length &&
      e.compiledGainCurve.length > 1 &&
      M.gain.setValueCurveAtTime(Float32Array.from(e.compiledGainCurve), R, l));
  let F = A;
  if (i.filterType) {
    const _ = t.createBiquadFilter();
    ((_.type = i.filterType),
      _.frequency.setValueAtTime(i.filterFrequency ?? 1200, R),
      _.Q.setValueAtTime(i.filterQ ?? 0.7, R),
      A.connect(_),
      (F = _),
      r({ node: _, cleanupDelayMs: Math.max(300, (E - t.currentTime + 0.18) * 1e3) }));
  }
  (F.connect(M), M.connect(v), v.connect(n));
  const L = Math.max(300, (E - t.currentTime + 0.18) * 1e3);
  (r({ node: A, cleanupDelayMs: L }),
    r({ node: M, cleanupDelayMs: L }),
    r({ node: v, cleanupDelayMs: L }));
  let B = 0,
    O = 0,
    /** @type {Float32Array} */ T;
  (i.oscillators.forEach((_) => {
    const G = t.createOscillator(),
      j = t.createGain(),
      N = Number.isFinite(_.detune ?? NaN) ? Number(_.detune) : 0,
      W = Number.isFinite(_.freqMul ?? NaN) ? Math.max(0.125, Number(_.freqMul)) : 1,
      V = Number.isFinite(_.durationMul ?? NaN) ? Math.max(0.1, Number(_.durationMul)) : 1,
      U = Number.isFinite(_.startOffsetSec ?? NaN) ? Math.max(0, Number(_.startOffsetSec)) : 0,
      H = R + U,
      q = Math.min(E, H + Math.max(0.04, l * V + b)),
      K = d * W * Math.pow(2, N / 1200),
      Y = Math.max(20, Math.min(12e3, K)),
      J = Math.max(20, Math.min(12e3, c * W * Math.pow(2, N / 1200)));
    ((G.type = _.type),
      G.frequency.setValueAtTime(Y, H),
      $ne(G.detune, y, H, Math.max(0.012, q - H)),
      e.compiledPitchSemitones &&
        e.compiledPitchSemitones.length > 1 &&
        ((T ??= Float32Array.from(e.compiledPitchSemitones, (X) => X * 100)),
        G.detune.setValueCurveAtTime(T, H, Math.max(0.012, q - H))),
      j.gain.setValueAtTime(Math.max(1e-4, _.gain), H),
      G.connect(j),
      j.connect(A));
    const Z = Math.max(300, (q - t.currentTime + 0.18) * 1e3);
    (r({ node: G }), r({ node: j, cleanupDelayMs: Z }));
    const te = clampNum(d / Math.max(1, c), 0.125, 8);
    (Nye({
      activeSynthVoices: a,
      id: `${o}:${B}`,
      endTime: E,
      baseTargetValue: J,
      frequencyTargets: [G.frequency],
      noteStart: H,
      noteEnd: q,
      lastAppliedRatio: te
    }),
      (B += 1),
      G.start(H),
      G.stop(q),
      (O += 1));
  }),
    O > 0 && ea("scheduled-tone-oscillator", "oscillator-start", O));
}
const _ye = jee,
  cL = Dj("melodic_loop");
Object.fromEntries(cL.map((e) => [e.id, e]));
function zye(e) {
  return `sample:${e}`;
}
function gW(e) {
  return {
    id: zye(e.id),
    label: e.name,
    groupId: "samples",
    family: "sample",
    originLabel: "Samples",
    hint: Xp(e),
    adapterPresetId: null,
    waveStarterPresetId: null,
    sourceKind: "sample",
    surfaceSupport: {
      melodic_loop: "full",
      wave_starter: "experimental",
      particle: "hidden",
      drone: "hidden"
    },
    sampleId: e.id,
    baseHz: e.baseHz
  };
}
function bW(/** @type {string} */ e, t = []) {
  if (!e) return null;
  if (e.startsWith("sample:")) {
    const n = e.slice(7),
      r = t.find((a) => a.id === n);
    return r ? gW(r) : null;
  }
  return LF(e);
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
cL.map((e) => ({ id: e.id, label: e.label, hint: e.hint }));
const Hye = {
  glass_ping: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.6,
      type: "triangle",
      volumeMul: 1,
      q: 2,
      cutoff: 1800
    },
    {
      freqMul: 2,
      offsetSeconds: 0.02,
      durationSeconds: 0.28,
      type: "sine",
      volumeMul: 0.45,
      q: 1,
      cutoff: 2400
    }
  ],
  marimba: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.28,
      type: "sine",
      volumeMul: 1.1,
      q: 1,
      cutoff: 1200
    },
    {
      freqMul: 4.02,
      offsetSeconds: 0,
      durationSeconds: 0.1,
      type: "triangle",
      volumeMul: 0.34,
      q: 1,
      cutoff: 3e3
    }
  ],
  soft_pluck: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.6,
      type: "sawtooth",
      volumeMul: 0.7,
      q: 4,
      cutoff: 800
    }
  ],
  fm_bell: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.82,
      type: "sine",
      volumeMul: 1,
      q: 1,
      cutoff: 2e3
    },
    {
      freqMul: 1.414,
      offsetSeconds: 0,
      durationSeconds: 0.52,
      type: "sine",
      volumeMul: 0.5,
      q: 1,
      cutoff: 2e3
    },
    {
      freqMul: 2.828,
      offsetSeconds: 0,
      durationSeconds: 0.26,
      type: "triangle",
      volumeMul: 0.24,
      q: 1,
      cutoff: 3e3
    }
  ],
  pizzicato: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.14,
      type: "sawtooth",
      volumeMul: 0.84,
      q: 1,
      cutoff: 2500
    },
    {
      freqMul: 1,
      offsetSeconds: 0.01,
      durationSeconds: 0.09,
      type: "square",
      volumeMul: 0.34,
      q: 3,
      cutoff: 1200
    }
  ],
  steel_pan: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.52,
      type: "triangle",
      volumeMul: 0.86,
      q: 1,
      cutoff: 1500
    },
    {
      freqMul: 1.18,
      offsetSeconds: 0.02,
      durationSeconds: 0.42,
      type: "sine",
      volumeMul: 0.48,
      q: 1,
      cutoff: 2500
    },
    {
      freqMul: 2.5,
      offsetSeconds: 0.05,
      durationSeconds: 0.28,
      type: "sine",
      volumeMul: 0.22,
      q: 1,
      cutoff: 3e3
    }
  ],
  crystal_bowl: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 1.5,
      type: "sine",
      volumeMul: 1,
      q: 1,
      cutoff: 1e3
    },
    {
      freqMul: 1.0034,
      offsetSeconds: 0.1,
      durationSeconds: 1.5,
      type: "sine",
      volumeMul: 1,
      q: 1,
      cutoff: 1e3
    }
  ],
  woodblock: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.08,
      type: "square",
      volumeMul: 0.8,
      q: 1,
      cutoff: 1200
    },
    {
      freqMul: 0.5,
      offsetSeconds: 0,
      durationSeconds: 0.06,
      type: "triangle",
      volumeMul: 1.1,
      q: 1,
      cutoff: 800
    }
  ],
  kalimba: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.42,
      type: "sine",
      volumeMul: 1,
      q: 1,
      cutoff: 1400
    },
    {
      freqMul: 2.5,
      offsetSeconds: 0.01,
      durationSeconds: 0.18,
      type: "triangle",
      volumeMul: 0.38,
      q: 1,
      cutoff: 2200
    },
    {
      freqMul: 4,
      offsetSeconds: 0.03,
      durationSeconds: 0.1,
      type: "sine",
      volumeMul: 0.18,
      q: 1,
      cutoff: 2800
    }
  ],
  gong: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 1.2,
      type: "sine",
      volumeMul: 1,
      q: 0.8,
      cutoff: 600
    },
    {
      freqMul: 1.5,
      offsetSeconds: 0.04,
      durationSeconds: 0.9,
      type: "triangle",
      volumeMul: 0.52,
      q: 1,
      cutoff: 1200
    },
    {
      freqMul: 2.25,
      offsetSeconds: 0.08,
      durationSeconds: 0.6,
      type: "sine",
      volumeMul: 0.28,
      q: 1,
      cutoff: 1800
    },
    {
      freqMul: 3,
      offsetSeconds: 0.12,
      durationSeconds: 0.35,
      type: "triangle",
      volumeMul: 0.14,
      q: 1,
      cutoff: 2400
    }
  ],
  chime: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.48,
      type: "sine",
      volumeMul: 1,
      q: 1.2,
      cutoff: 2200
    },
    {
      freqMul: 2.5,
      offsetSeconds: 0.01,
      durationSeconds: 0.32,
      type: "triangle",
      volumeMul: 0.42,
      q: 1,
      cutoff: 2800
    },
    {
      freqMul: 3.5,
      offsetSeconds: 0.02,
      durationSeconds: 0.18,
      type: "sine",
      volumeMul: 0.22,
      q: 1,
      cutoff: 3200
    }
  ],
  tine: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.22,
      type: "sine",
      volumeMul: 1,
      q: 1.4,
      cutoff: 2600
    },
    {
      freqMul: 2.25,
      offsetSeconds: 0.005,
      durationSeconds: 0.14,
      type: "triangle",
      volumeMul: 0.48,
      q: 1,
      cutoff: 3200
    },
    {
      freqMul: 4.5,
      offsetSeconds: 0.01,
      durationSeconds: 0.08,
      type: "sine",
      volumeMul: 0.2,
      q: 1,
      cutoff: 3400
    }
  ],
  reed_tap: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.16,
      type: "sine",
      volumeMul: 1,
      q: 1.2,
      cutoff: 1400
    },
    {
      freqMul: 1.5,
      offsetSeconds: 0.008,
      durationSeconds: 0.1,
      type: "triangle",
      volumeMul: 0.44,
      q: 1,
      cutoff: 2e3
    },
    {
      freqMul: 2.25,
      offsetSeconds: 0.014,
      durationSeconds: 0.06,
      type: "sine",
      volumeMul: 0.2,
      q: 1,
      cutoff: 2400
    }
  ],
  blip: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.08,
      type: "sine",
      volumeMul: 1,
      q: 1.2,
      cutoff: 2e3
    },
    {
      freqMul: 2,
      offsetSeconds: 0.004,
      durationSeconds: 0.04,
      type: "triangle",
      volumeMul: 0.5,
      q: 1,
      cutoff: 2800
    }
  ],
  spark: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.06,
      type: "sine",
      volumeMul: 1,
      q: 1.4,
      cutoff: 2600
    },
    {
      freqMul: 2.5,
      offsetSeconds: 0.002,
      durationSeconds: 0.04,
      type: "triangle",
      volumeMul: 0.6,
      q: 1,
      cutoff: 3200
    }
  ],
  shimmer: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.32,
      type: "sine",
      volumeMul: 1,
      q: 1.2,
      cutoff: 2e3
    },
    {
      freqMul: 1.26,
      offsetSeconds: 0.02,
      durationSeconds: 0.24,
      type: "sine",
      volumeMul: 0.5,
      q: 1,
      cutoff: 2400
    },
    {
      freqMul: 2,
      offsetSeconds: 0.04,
      durationSeconds: 0.16,
      type: "triangle",
      volumeMul: 0.35,
      q: 1,
      cutoff: 2800
    },
    {
      freqMul: 2.5,
      offsetSeconds: 0.06,
      durationSeconds: 0.1,
      type: "sine",
      volumeMul: 0.18,
      q: 1,
      cutoff: 3200
    }
  ],
  dust: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.18,
      type: "sine",
      volumeMul: 0.9,
      q: 1,
      cutoff: 1600
    },
    {
      freqMul: 1.5,
      offsetSeconds: 0.008,
      durationSeconds: 0.1,
      type: "triangle",
      volumeMul: 0.35,
      q: 1,
      cutoff: 2200
    }
  ],
  pebble: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.12,
      type: "sine",
      volumeMul: 0.85,
      q: 1.2,
      cutoff: 1400
    },
    {
      freqMul: 1.33,
      offsetSeconds: 0.006,
      durationSeconds: 0.08,
      type: "triangle",
      volumeMul: 0.4,
      q: 1,
      cutoff: 2e3
    }
  ]
};
function yW(/** @type {Xen.ComposerTrack} */ e, /** @type {Xen.ComposerNote} */ t) {
  const n =
    typeof t?.instrumentPresetOverride == "string" ? String(t.instrumentPresetOverride) : null;
  return n && n.trim() ? n : e.instrumentPreset;
}
/** Loads every instrument the request needs. @param {Xen.RenderRequest} e @param {AudioContext} t @returns {Promise<Map<string, any>>} A Xen.InstrumentBank */
async function SW(e, t) {
  return loadMelodicInstrumentSources(e, t);
}
const Vye = {
  ...Hye,
  velvet_bloom: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 1.1,
      type: "triangle",
      volumeMul: 1,
      q: 1.1,
      cutoff: 1500
    },
    {
      freqMul: 1.45,
      offsetSeconds: 0.05,
      durationSeconds: 0.88,
      type: "sine",
      volumeMul: 0.38,
      q: 1,
      cutoff: 1900
    },
    {
      freqMul: 2.04,
      offsetSeconds: 0.1,
      durationSeconds: 0.56,
      type: "sine",
      volumeMul: 0.2,
      q: 1,
      cutoff: 2400
    }
  ],
  shimmer_pad: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 1.4,
      type: "sine",
      volumeMul: 1,
      q: 1,
      cutoff: 1400
    },
    {
      freqMul: 2.01,
      offsetSeconds: 0.06,
      durationSeconds: 1,
      type: "triangle",
      volumeMul: 0.3,
      q: 1,
      cutoff: 2200
    },
    {
      freqMul: 3.02,
      offsetSeconds: 0.12,
      durationSeconds: 0.72,
      type: "sine",
      volumeMul: 0.18,
      q: 1,
      cutoff: 3e3
    }
  ],
  dust_chime: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.18,
      type: "sine",
      volumeMul: 0.76,
      q: 2.8,
      cutoff: 3200
    },
    {
      freqMul: 2.62,
      offsetSeconds: 0.008,
      durationSeconds: 0.12,
      type: "triangle",
      volumeMul: 0.22,
      q: 1.8,
      cutoff: 4200
    },
    {
      freqMul: 3.92,
      offsetSeconds: 0.016,
      durationSeconds: 0.09,
      type: "sine",
      volumeMul: 0.12,
      q: 1.4,
      cutoff: 5200
    }
  ],
  rubber_click: [
    {
      freqMul: 0.84,
      offsetSeconds: 0,
      durationSeconds: 0.08,
      type: "triangle",
      volumeMul: 1,
      q: 1.2,
      cutoff: 1100
    },
    {
      freqMul: 0.52,
      offsetSeconds: 0.004,
      durationSeconds: 0.05,
      type: "sine",
      volumeMul: 0.24,
      q: 1,
      cutoff: 620
    }
  ],
  reed_pop: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.16,
      type: "square",
      volumeMul: 0.84,
      q: 2.2,
      cutoff: 1600
    },
    {
      freqMul: 1.46,
      offsetSeconds: 0.008,
      durationSeconds: 0.11,
      type: "triangle",
      volumeMul: 0.24,
      q: 2.8,
      cutoff: 2400
    }
  ],
  granular_spark: [
    {
      freqMul: 1,
      offsetSeconds: 0,
      durationSeconds: 0.08,
      type: "triangle",
      volumeMul: 0.62,
      q: 3.2,
      cutoff: 2600
    },
    {
      freqMul: 2.22,
      offsetSeconds: 0.003,
      durationSeconds: 0.06,
      type: "sine",
      volumeMul: 0.2,
      q: 2.4,
      cutoff: 4200
    },
    {
      freqMul: 3.36,
      offsetSeconds: 0.01,
      durationSeconds: 0.05,
      type: "sine",
      volumeMul: 0.12,
      q: 1.8,
      cutoff: 5200
    }
  ]
};
function uo(e, t) {
  const n = e.slice(0, 4),
    r = Math.max(0.08, ...n.map((i) => i.durationSeconds ?? 0.18)),
    a =
      n.reduce((i, s) => i + (s.cutoff ?? 1600) * s.volumeMul, 0) /
      Math.max(
        0.001,
        n.reduce((i, s) => i + s.volumeMul, 0)
      ),
    o =
      n.reduce((i, s) => i + (s.q ?? 1) * s.volumeMul, 0) /
      Math.max(
        0.001,
        n.reduce((i, s) => i + s.volumeMul, 0)
      );
  return {
    oscillators: n.map((i) => ({
      type: i.type,
      gain: clampNumLo(0.14 * i.volumeMul, 0.04, 0.34),
      freqMul: i.freqMul,
      startOffsetSec: i.offsetSeconds ?? 0,
      durationMul: clampNumLo((i.durationSeconds ?? r) / r, 0.18, 1.2)
    })),
    filterType: a >= 2200 ? "bandpass" : a <= 900 ? "lowpass" : "highpass",
    filterFrequency: clampNumLo(a, 420, 5200),
    filterQ: clampNumLo(o, 0.5, 4.5),
    attackScale: t?.attackScale ?? 0.03,
    releaseScale: t?.releaseScale ?? clampNumLo(r * 0.55, 0.14, 0.9),
    transientGain: t?.transientGain ?? 0.12,
    panSpread: t?.panSpread ?? 0.18,
    octaveBias: t?.octaveBias
  };
}
function Wye(/** @type {string} */ e) {
  switch (e) {
    case "glass_ping":
      return uo(
        [
          { freqMul: 1, type: "triangle", volumeMul: 1, durationSeconds: 0.42, cutoff: 1800, q: 2 },
          {
            freqMul: 2,
            type: "sine",
            volumeMul: 0.36,
            durationSeconds: 0.28,
            offsetSeconds: 0.02,
            cutoff: 2600,
            q: 1.1
          }
        ],
        { attackScale: 0.015, releaseScale: 0.32, transientGain: 0.18, panSpread: 0.2 }
      );
    case "soft_pluck":
      return uo(
        [{ freqMul: 1, type: "sine", volumeMul: 1, durationSeconds: 0.28, cutoff: 1200, q: 1.2 }],
        { attackScale: 0.015, releaseScale: 0.22, transientGain: 0.2, panSpread: 0.18 }
      );
    case "bell_tone":
      return uo(
        [
          { freqMul: 1, type: "sine", volumeMul: 1, durationSeconds: 0.5, cutoff: 2400, q: 1.1 },
          {
            freqMul: 2,
            type: "triangle",
            volumeMul: 0.42,
            durationSeconds: 0.3,
            offsetSeconds: 0.02,
            cutoff: 3200,
            q: 1
          }
        ],
        { attackScale: 0.012, releaseScale: 0.5, transientGain: 0.14, panSpread: 0.2 }
      );
    case "clean_pluck":
      return uo(
        [
          {
            freqMul: 1,
            type: "sawtooth",
            volumeMul: 0.84,
            durationSeconds: 0.24,
            cutoff: 900,
            q: 2.6
          }
        ],
        { attackScale: 0.01, releaseScale: 0.18, transientGain: 0.2, panSpread: 0.14 }
      );
    case "deep_sub":
      return uo(
        [
          { freqMul: 1, type: "sine", volumeMul: 1, durationSeconds: 0.58, cutoff: 520, q: 1.2 },
          {
            freqMul: 2,
            type: "triangle",
            volumeMul: 0.18,
            durationSeconds: 0.42,
            offsetSeconds: 0.03,
            cutoff: 760,
            q: 1
          }
        ],
        { attackScale: 0.04, releaseScale: 0.42, transientGain: 0.08, panSpread: 0.08 }
      );
    case "vibrato_glass":
      return uo(
        [
          {
            freqMul: 1,
            type: "triangle",
            volumeMul: 0.82,
            durationSeconds: 0.54,
            cutoff: 2100,
            q: 1.6
          },
          {
            freqMul: 2.01,
            type: "sine",
            volumeMul: 0.3,
            durationSeconds: 0.42,
            offsetSeconds: 0.018,
            cutoff: 2600,
            q: 1.1
          },
          {
            freqMul: 0.998,
            type: "sine",
            volumeMul: 0.18,
            durationSeconds: 0.62,
            offsetSeconds: 0.028,
            cutoff: 1700,
            q: 1
          }
        ],
        { attackScale: 0.08, releaseScale: 0.56, transientGain: 0.06, panSpread: 0.18 }
      );
    case "tape_halo":
      return uo(
        [
          {
            freqMul: 1,
            type: "triangle",
            volumeMul: 0.8,
            durationSeconds: 0.8,
            cutoff: 1400,
            q: 1.2
          },
          {
            freqMul: 1.5,
            type: "sine",
            volumeMul: 0.36,
            durationSeconds: 0.62,
            offsetSeconds: 0.03,
            cutoff: 1800,
            q: 1
          },
          {
            freqMul: 0.5,
            type: "sine",
            volumeMul: 0.22,
            durationSeconds: 0.7,
            offsetSeconds: 0.05,
            cutoff: 900,
            q: 0.8
          }
        ],
        { attackScale: 0.18, releaseScale: 0.74, transientGain: 0.03, panSpread: 0.16 }
      );
    case "membrane_thump":
      return uo(
        [
          {
            freqMul: 0.5,
            type: "triangle",
            volumeMul: 1,
            durationSeconds: 0.22,
            cutoff: 560,
            q: 1.1
          },
          {
            freqMul: 0.98,
            type: "sine",
            volumeMul: 0.24,
            durationSeconds: 0.14,
            offsetSeconds: 0.01,
            cutoff: 760,
            q: 1
          }
        ],
        {
          attackScale: 0.01,
          releaseScale: 0.16,
          transientGain: 0.22,
          panSpread: 0.1,
          octaveBias: -1
        }
      );
    case "reed_sigh":
      return uo(
        [
          {
            freqMul: 1,
            type: "square",
            volumeMul: 0.84,
            durationSeconds: 0.3,
            cutoff: 1300,
            q: 2.4
          },
          {
            freqMul: 1.5,
            type: "triangle",
            volumeMul: 0.28,
            durationSeconds: 0.28,
            offsetSeconds: 0.018,
            cutoff: 1800,
            q: 2.8
          }
        ],
        { attackScale: 0.02, releaseScale: 0.28, transientGain: 0.16, panSpread: 0.12 }
      );
    case "spark_chime":
      return uo(
        [
          { freqMul: 1, type: "sine", volumeMul: 0.76, durationSeconds: 0.16, cutoff: 3e3, q: 3.4 },
          {
            freqMul: 2.48,
            type: "triangle",
            volumeMul: 0.22,
            durationSeconds: 0.12,
            offsetSeconds: 0.01,
            cutoff: 4200,
            q: 2.2
          },
          {
            freqMul: 3.72,
            type: "sine",
            volumeMul: 0.14,
            durationSeconds: 0.1,
            offsetSeconds: 0.016,
            cutoff: 5200,
            q: 1.6
          }
        ],
        { attackScale: 0.01, releaseScale: 0.22, transientGain: 0.18, panSpread: 0.24 }
      );
    case "bowed_glass":
      return uo(
        [
          {
            freqMul: 1,
            type: "triangle",
            volumeMul: 0.72,
            durationSeconds: 0.9,
            cutoff: 2e3,
            q: 1.6
          },
          {
            freqMul: 2.01,
            type: "sine",
            volumeMul: 0.24,
            durationSeconds: 0.76,
            offsetSeconds: 0.06,
            cutoff: 2800,
            q: 1.1
          },
          {
            freqMul: 0.5,
            type: "sine",
            volumeMul: 0.14,
            durationSeconds: 0.68,
            offsetSeconds: 0.03,
            cutoff: 1200,
            q: 0.9
          }
        ],
        { attackScale: 0.18, releaseScale: 0.78, transientGain: 0.04, panSpread: 0.18 }
      );
    case "kalimba_tine":
      return uo(
        [
          {
            freqMul: 1,
            type: "triangle",
            volumeMul: 0.84,
            durationSeconds: 0.24,
            cutoff: 2200,
            q: 2.1
          },
          {
            freqMul: 2.04,
            type: "sine",
            volumeMul: 0.22,
            durationSeconds: 0.16,
            offsetSeconds: 0.012,
            cutoff: 3200,
            q: 1.2
          }
        ],
        { attackScale: 0.012, releaseScale: 0.22, transientGain: 0.18, panSpread: 0.18 }
      );
    case "gong_wash":
      return uo(
        [
          {
            freqMul: 1,
            type: "sine",
            volumeMul: 0.82,
            durationSeconds: 0.66,
            cutoff: 1600,
            q: 1.4
          },
          {
            freqMul: 1.5,
            type: "triangle",
            volumeMul: 0.28,
            durationSeconds: 0.52,
            offsetSeconds: 0.02,
            cutoff: 2200,
            q: 1.1
          },
          {
            freqMul: 2.48,
            type: "sine",
            volumeMul: 0.18,
            durationSeconds: 0.4,
            offsetSeconds: 0.06,
            cutoff: 2600,
            q: 1
          }
        ],
        { attackScale: 0.08, releaseScale: 0.62, transientGain: 0.08, panSpread: 0.2 }
      );
    case "chime_spray":
      return uo(
        [
          {
            freqMul: 1,
            type: "sine",
            volumeMul: 0.74,
            durationSeconds: 0.22,
            cutoff: 3400,
            q: 3.6
          },
          {
            freqMul: 2.62,
            type: "triangle",
            volumeMul: 0.22,
            durationSeconds: 0.14,
            offsetSeconds: 0.01,
            cutoff: 4600,
            q: 2.2
          },
          {
            freqMul: 3.94,
            type: "sine",
            volumeMul: 0.12,
            durationSeconds: 0.1,
            offsetSeconds: 0.016,
            cutoff: 5400,
            q: 1.8
          }
        ],
        { attackScale: 0.012, releaseScale: 0.26, transientGain: 0.18, panSpread: 0.24 }
      );
    case "dust_pulse":
      return uo(
        [
          {
            freqMul: 1,
            type: "triangle",
            volumeMul: 0.62,
            durationSeconds: 0.14,
            cutoff: 2600,
            q: 2.8
          },
          {
            freqMul: 2.2,
            type: "sine",
            volumeMul: 0.18,
            durationSeconds: 0.1,
            offsetSeconds: 0.004,
            cutoff: 4200,
            q: 2.2
          },
          {
            freqMul: 3.36,
            type: "sine",
            volumeMul: 0.1,
            durationSeconds: 0.08,
            offsetSeconds: 0.012,
            cutoff: 5200,
            q: 1.6
          }
        ],
        { attackScale: 0.01, releaseScale: 0.18, transientGain: 0.14, panSpread: 0.22 }
      );
  }
}
function vW(/** @type {string} */ e) {
  const t = Vye[e];
  if (!t) return null;
  const n = new Set(["crystal_bowl", "velvet_bloom", "shimmer_pad", "shimmer"]),
    r = new Set(["gong", "dust", "pebble", "woodblock"]);
  return uo(t, {
    attackScale: n.has(e) ? 0.08 : 0.02,
    releaseScale: n.has(e) ? 0.72 : r.has(e) ? 0.26 : 0.42,
    transientGain: n.has(e) ? 0.05 : 0.14,
    panSpread: n.has(e) ? 0.14 : 0.2,
    octaveBias: r.has(e) ? -1 : void 0
  });
}
function qye(/** @type {string} */ e) {
  const t = Ix[e] ?? Ix.warm_pad,
    n = e === "dark_sub",
    r = n ? 2 : t.overtoneRatio,
    a = n ? 0 : t.overtoneDriftCents,
    o = e === "cello" || e === "membrane_bloom" ? -1 : void 0;
  return {
    oscillators: [
      { type: t.oscA, gain: clampNumLo(t.gainA * 10, 0.12, 0.32), freqMul: 1 },
      {
        type: t.oscB,
        gain: clampNumLo((t.gainBBase + t.gainBProfile) * (n ? 4.5 : 10), 0.035, n ? 0.11 : 0.24),
        freqMul: r,
        detune: a
      }
    ],
    filterType: t.filterType,
    filterFrequency: clampNumLo(t.cutoffBase + t.cutoffSpan * 0.35, 380, 3600),
    filterQ: clampNumLo(t.qBase + t.qSpan * 0.2, 0.5, 4.2),
    attackScale: 0.22,
    releaseScale: 0.92,
    transientGain: 0.03,
    panSpread: 0.1,
    octaveBias: o
  };
}
function Qye(/** @type {string} */ e) {
  const t = hg.find((r) => r.value === e);
  if (!t) return null;
  const n = vW(t.collision.preset);
  return n
    ? {
        ...n,
        oscillators: n.oscillators.map((r, a) => ({
          ...r,
          gain: clampNumLo(r.gain * t.collision.ampMul * (a === 0 ? 1 : 0.82), 0.03, 0.34),
          freqMul: (r.freqMul ?? 1) * t.collision.freqMul
        })),
        attackScale: clampNumLo(n.attackScale * 0.9, 0.01, 0.2),
        releaseScale: clampNumLo(n.releaseScale * 0.9, 0.12, 0.9)
      }
    : null;
}
function Uye(/** @type {string} */ e) {
  return e.startsWith("wave:")
    ? Wye(e.slice(5))
    : e.startsWith("particle:")
      ? vW(e.slice(9))
      : e.startsWith("drone:")
        ? qye(e.slice(6))
        : e.startsWith("resident:")
          ? Qye(e.slice(9))
          : null;
}
/** The instrument of a preset; what is not in the bank is a plain synthesizer. @param {string} e @param {Xen.InstrumentBank} t @returns {import('../ts/melodic/melodicRender').LoadedInstrument} */
function dL(e, t) {
  const n = e ? t.get(e) : void 0;
  if (n) return n;
  if (typeof e === "string" && e.startsWith("nodal:"))
    throw new Error("Nodal instrument source missing: " + e);
  const a = bW(e)?.adapterPresetId ?? e ?? "subPulse",
    o = typeof a == "string" ? Uye(a) : null;
  return { kind: "synth", presetId: a, voice: o ?? $3[a] ?? $3.subPulse };
}
const $3 = {
  subPulse: {
    oscillators: [
      { type: "sine", gain: 0.78 },
      { type: "sawtooth", gain: 0.22, detune: -4 }
    ],
    filterType: "lowpass",
    filterFrequency: 920,
    filterQ: 0.5,
    attackScale: 0.08,
    releaseScale: 0.34,
    transientGain: 0.12,
    panSpread: 0.06,
    octaveBias: -1
  },
  acidSquare: {
    oscillators: [
      { type: "square", gain: 0.55 },
      { type: "sawtooth", gain: 0.4, detune: 6 }
    ],
    filterType: "bandpass",
    filterFrequency: 1200,
    filterQ: 2.5,
    attackScale: 0.04,
    releaseScale: 0.22,
    transientGain: 0.18,
    panSpread: 0.08,
    octaveBias: -1
  },
  reedTone: {
    oscillators: [
      { type: "sawtooth", gain: 0.52 },
      { type: "triangle", gain: 0.34, detune: -3 }
    ],
    filterType: "bandpass",
    filterFrequency: 980,
    filterQ: 1.6,
    attackScale: 0.06,
    releaseScale: 0.3,
    transientGain: 0.1,
    panSpread: 0.12
  },
  glassPad: {
    oscillators: [
      { type: "sine", gain: 0.62 },
      { type: "triangle", gain: 0.24, detune: 5 },
      { type: "sine", gain: 0.12, detune: 12 }
    ],
    filterType: "lowpass",
    filterFrequency: 2800,
    filterQ: 0.2,
    attackScale: 0.18,
    releaseScale: 0.55,
    transientGain: 0.06,
    panSpread: 0.16
  },
  airPluck: {
    oscillators: [
      { type: "triangle", gain: 0.45 },
      { type: "square", gain: 0.16, detune: 7 }
    ],
    filterType: "highpass",
    filterFrequency: 640,
    filterQ: 0.9,
    attackScale: 0.03,
    releaseScale: 0.18,
    transientGain: 0.2,
    panSpread: 0.2,
    octaveBias: 1
  },
  metalBloom: {
    oscillators: [
      { type: "triangle", gain: 0.3 },
      { type: "sawtooth", gain: 0.18, detune: 19 },
      { type: "square", gain: 0.14, detune: -17 }
    ],
    filterType: "highpass",
    filterFrequency: 1100,
    filterQ: 1.7,
    attackScale: 0.02,
    releaseScale: 0.28,
    transientGain: 0.16,
    panSpread: 0.22,
    octaveBias: 1
  },
  velvetChoir: {
    oscillators: [
      { type: "triangle", gain: 0.38 },
      { type: "sine", gain: 0.28, detune: 7 },
      { type: "sawtooth", gain: 0.12, detune: -7 }
    ],
    filterType: "lowpass",
    filterFrequency: 2100,
    filterQ: 0.45,
    attackScale: 0.2,
    releaseScale: 0.62,
    transientGain: 0.04,
    panSpread: 0.18
  },
  hollowPluck: {
    oscillators: [
      { type: "square", gain: 0.22 },
      { type: "triangle", gain: 0.34, detune: 3 },
      { type: "sine", gain: 0.16, detune: -12 }
    ],
    filterType: "bandpass",
    filterFrequency: 1450,
    filterQ: 1.2,
    attackScale: 0.025,
    releaseScale: 0.16,
    transientGain: 0.24,
    panSpread: 0.14
  },
  neonSaw: {
    oscillators: [
      { type: "sawtooth", gain: 0.48 },
      { type: "sawtooth", gain: 0.18, detune: 9 },
      { type: "square", gain: 0.14, detune: -7 }
    ],
    filterType: "lowpass",
    filterFrequency: 1900,
    filterQ: 0.8,
    attackScale: 0.03,
    releaseScale: 0.24,
    transientGain: 0.18,
    panSpread: 0.1
  },
  fmBell: {
    oscillators: [
      { type: "sine", gain: 0.42 },
      { type: "square", gain: 0.1, detune: 14 },
      { type: "triangle", gain: 0.16, detune: 28 }
    ],
    filterType: "highpass",
    filterFrequency: 900,
    filterQ: 0.7,
    attackScale: 0.015,
    releaseScale: 0.48,
    transientGain: 0.14,
    panSpread: 0.24,
    octaveBias: 1
  },
  bowGlass: {
    oscillators: [
      { type: "triangle", gain: 0.34 },
      { type: "sine", gain: 0.18, detune: 5 },
      { type: "sawtooth", gain: 0.08, detune: -5 }
    ],
    filterType: "bandpass",
    filterFrequency: 1650,
    filterQ: 1.1,
    attackScale: 0.14,
    releaseScale: 0.52,
    transientGain: 0.05,
    panSpread: 0.2
  },
  amberPad: {
    oscillators: [
      { type: "sine", gain: 0.34 },
      { type: "triangle", gain: 0.26, detune: -4 },
      { type: "sawtooth", gain: 0.1, detune: 4 }
    ],
    filterType: "lowpass",
    filterFrequency: 1450,
    filterQ: 0.35,
    attackScale: 0.24,
    releaseScale: 0.7,
    transientGain: 0.03,
    panSpread: 0.16
  },
  celloVoice: {
    oscillators: [
      { type: "sawtooth", gain: 0.42 },
      { type: "triangle", gain: 0.2, detune: -5 },
      { type: "sine", gain: 0.08, detune: 7 }
    ],
    filterType: "lowpass",
    filterFrequency: 980,
    filterQ: 0.9,
    attackScale: 0.08,
    releaseScale: 0.44,
    transientGain: 0.06,
    panSpread: 0.08,
    octaveBias: -1
  },
  saxLead: {
    oscillators: [
      { type: "sawtooth", gain: 0.36 },
      { type: "square", gain: 0.2, detune: 3 },
      { type: "triangle", gain: 0.1, detune: -4 }
    ],
    filterType: "bandpass",
    filterFrequency: 1200,
    filterQ: 1.8,
    attackScale: 0.04,
    releaseScale: 0.26,
    transientGain: 0.12,
    panSpread: 0.12
  },
  gongWashVoice: {
    oscillators: [
      { type: "sine", gain: 0.28 },
      { type: "triangle", gain: 0.16, detune: 19 },
      { type: "sawtooth", gain: 0.08, detune: -12 }
    ],
    filterType: "bandpass",
    filterFrequency: 1650,
    filterQ: 0.9,
    attackScale: 0.02,
    releaseScale: 0.66,
    transientGain: 0.18,
    panSpread: 0.24,
    octaveBias: 1
  },
  dustTexture: {
    oscillators: [
      { type: "triangle", gain: 0.26 },
      { type: "square", gain: 0.1, detune: 11 },
      { type: "sawtooth", gain: 0.08, detune: -17 }
    ],
    filterType: "highpass",
    filterFrequency: 1400,
    filterQ: 1.1,
    attackScale: 0.01,
    releaseScale: 0.22,
    transientGain: 0.2,
    panSpread: 0.26,
    octaveBias: 1
  },
  woodPulse: {
    oscillators: [
      { type: "triangle", gain: 0.3 },
      { type: "square", gain: 0.12, detune: -3 },
      { type: "sine", gain: 0.08, detune: 12 }
    ],
    filterType: "bandpass",
    filterFrequency: 980,
    filterQ: 1.4,
    attackScale: 0.012,
    releaseScale: 0.12,
    transientGain: 0.22,
    panSpread: 0.16
  },
  haloStrings: {
    oscillators: [
      { type: "triangle", gain: 0.28 },
      { type: "sawtooth", gain: 0.14, detune: -4 },
      { type: "sine", gain: 0.12, detune: 7 }
    ],
    filterType: "lowpass",
    filterFrequency: 2100,
    filterQ: 0.4,
    attackScale: 0.18,
    releaseScale: 0.6,
    transientGain: 0.04,
    panSpread: 0.18
  }
};
