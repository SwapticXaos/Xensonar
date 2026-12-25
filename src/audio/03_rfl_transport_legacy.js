/**
 * Root-Follow Loop (RFL) — Window Partition Scheduler & Transport Planner
 *
 * Part of js-010-main-bundle. Computes exact loop-cycle note/segment dispatch
 * across contiguous audio scheduling windows with live-tempo glide support and
 * boundary-safe exactly-once event partitioning.
 */

async function Fye(e) {
  const {
      ctx: t,
      entry: n,
      quantizeBpm: r,
      rootFollowLoopTimeMode: a,
      refs: o,
      dynamicRefs: i,
      transportAnchor: s
    } = e,
    __lfBpm = r,
    l = o.cacheRef.current.get(n.id);
  if (!l || !o.gainRef.current)
    return {
      nextSliceStart: e.nextSliceStart,
      sessionAnchorHz: e.sessionAnchorHz,
      materialSmoothedRootHz: e.materialSmoothedRootHz ?? null,
      delayMs: 16
    };
  const generation = o.tokenRef.current,
    ownerGain = o.gainRef.current,
    alive = () =>
      o.tokenRef.current === generation && o.gainRef.current === ownerGain && t.state !== "closed",
    cancelled = () => ({
      nextSliceStart: e.nextSliceStart,
      sessionAnchorHz: e.sessionAnchorHz,
      materialSmoothedRootHz: e.materialSmoothedRootHz ?? null,
      delayMs: 20
    });
  let c = 1200;
  const d = Nbe({ refs: o, getCleanupDelayMs: () => c }),
    p = eW({ refs: o, getCleanupDelayMs: () => c }),
    f = qV(),
    b = (60 / Math.max(40, r || 108)) * 4,
    fractionalBars = Number.isFinite(n?.bars) && n.bars > 0 && n.bars < 1,
    g = fractionalBars ? n.bars * tV(a) : Hw(n, a),
    y = fractionalBars ? b * g : Math.max(0.25, b * g),
    x = Sye({
      baseDesiredLoopDur: y,
      transportAnchor: s,
      impulseRasterWindow: e.impulseRasterWindow ?? null
    }),
    {
      impulseRasterWindow: A,
      desiredLoopDur: M,
      materialTransportAnchor: v,
      materialRenderHorizonEnd: w,
      impulseRasterSpeedFactor: R,
      clockInterpretation: k
    } = x,
    I = Math.max(0, Math.min(l.duration - 0.01, n.loopStartSec ?? 0)),
    E = Math.max(I + 0.01, Math.min(l.duration, n.loopEndSec ?? l.duration)),
    F = Math.max(0.01, E - I),
    L = i.granulationModeRef.current,
    B = tW({ policy: e.rootFollowPolicy, pressureBias: e.audioPressureBias ?? 0 }),
    materialSettings = __f442RFLMaterialSettings(o, i.granularSettingsRef.current, L, B),
    O =
      fractionalBars && M < 0.25
        ? { ...materialSettings.settings, qualityMode: "fragment" }
        : materialSettings.settings,
    T = fractionalBars && M < 0.25 ? vG(O) : materialSettings.tuning;
  // FMB04: A short loop must never be silently enlarged to the 25 ms window floor.
  // Resident/raw Worklets remain protected by their 250 ms validator.  The short
  // fractional path uses the existing legacy fragmentation and pitch/phase engine.
  // Other (whole-bar) material remains on its original route.
  if (fractionalBars) {
    const rawImpulse = A
      ? A.clockMode === "mute-pattern"
        ? Number(A.rootFollowWindowDurationSec)
        : Math.min(y, Number(A.slotDurationSec))
      : y;
    if (!(y >= yye) || !(rawImpulse >= yye)) {
      const key = [
        o.tokenRef.current,
        n.id,
        n.bars,
        r,
        a,
        A?.clockMode ?? "normal",
        rawImpulse
      ].join("|");
      if (o.__xenFMB04LastUnsupported !== key) {
        o.__xenFMB04LastUnsupported = key;
        console.warn("[xensonar][fractional-root-follow] Cannot play cycle below 25ms:", {
          entryId: n.id,
          materialBars: n.bars,
          baseDurationSec: y,
          effectiveDurationSec: rawImpulse,
          bpm: r,
          timeMode: a
        });
        Fn(o.trafficRef?.current, {
          subsystem: "root-follow",
          kind: "fractional-cycle-unsupported",
          audioNowSec: t.currentTime,
          detail: {
            entryId: n.id,
            materialBars: n.bars,
            baseDurationSec: y,
            effectiveDurationSec: rawImpulse,
            reason: "below-25ms-legacy-window"
          }
        });
      }
      return {
        nextSliceStart: e.nextSliceStart,
        sessionAnchorHz: e.sessionAnchorHz,
        materialSmoothedRootHz: e.materialSmoothedRootHz ?? null,
        delayMs: 250,
        unsupportedReason: "fractional-root-follow-below-25ms"
      };
    }
  }
  {
    const Ie = o.tokenRef.current,
      Qe =
        !f &&
        (O.qualityMode === "base" || O.qualityMode === "fragment") &&
        !A &&
        !(fractionalBars && M < 0.25) &&
        hW(e.rootFollowPolicy?.voiceEngineMode),
      Ne = Qe && !(fractionalBars && M < 0.25) ? v3(t, o.gainRef.current) : null;
    Ne &&
      (Ne.drosselnWalzeBedOnly(),
      Ne.setElasticGain(Math.max(1e-4, Math.min(0.32, i.volumeRef.current * 0.92)), 0.038));
    const Ue = O.stepMs / 1e3,
      Ye = Math.max(
        e.nextSliceStart,
        rs({
          transportAnchor: v,
          stepSec: Ue,
          earliestStart: Math.max(t.currentTime + Math.max(O.startLeadMs, t._cid ? 45 : 0) / 1e3, v)
        })
      ),
      Ve = await Nne({
        ctx: t,
        refs: o,
        buffer: l,
        entryId: n.id,
        destination: Ne?.getElasticDestination() ?? o.gainRef.current,
        eligible: Qe,
        firstWindowSec: Ye,
        program: {
          warp: __XenLiveTempo.warpSpec(v, __lfBpm),
          mode: O.qualityMode,
          transportAnchorSec: v,
          desiredLoopDurationSec: M,
          loopStartSec: I,
          loopEndSec: E,
          stepSec: Ue,
          windowSec: O.windowMs / 1e3,
          rawTargetHz: clampNum(__XenBassGrid.quantizeRFL(i.getCurrentRootHzRef.current()), 27.5, 3520),
          entryRootHz: n.rootHz ?? null,
          sessionAnchorHz: e.sessionAnchorHz,
          smoothedRootHz: e.materialSmoothedRootHz ?? null,
          tuning: T
        }
      });
    if (o.tokenRef.current !== Ie || !o.gainRef.current)
      return {
        nextSliceStart: e.nextSliceStart,
        sessionAnchorHz: e.sessionAnchorHz,
        materialSmoothedRootHz: e.materialSmoothedRootHz ?? null,
        delayMs: 20
      };
    if (Ve.handled)
      return {
        nextSliceStart: Ye,
        sessionAnchorHz: e.sessionAnchorHz,
        materialSmoothedRootHz: e.materialSmoothedRootHz ?? null,
        delayMs: 20
      };
    Ve.resume && (e = { ...e, ...Ve.resume });
  }
  if (ube() && O.qualityMode === "base" && !A) {
    const Ie = O.stepMs / 1e3,
      Qe = O.windowMs / 1e3,
      Ne = O.startLeadMs / 1e3,
      Ue = Math.max(0.012, Math.min(0.08, Ie)),
      Ye = Math.max(t.currentTime + Ne, v);
    let Ve = Math.max(e.nextSliceStart, rs({ transportAnchor: v, stepSec: Ie, earliestStart: Ye }));
    (Ve < t.currentTime - Qe &&
      (Ve = rs({ transportAnchor: v, stepSec: Ie, earliestStart: t.currentTime + Ne })),
      (Ve = W2({
        ctx: t,
        refs: o,
        nextSliceStart: Ve,
        transportAnchor: v,
        sliceStepSec: Ie,
        minimumLeadInSec: Ne,
        mode: "flowing",
        envelope: B
      })));
    const tt = V2({
        liveTempoBpm: __lfBpm,
        ctx: t,
        entryId: n.id,
        loopStart: I,
        loopEnd: E,
        sourceDuration: F,
        desiredLoopDur: M,
        transportAnchor: v,
        planSequence: Math.max(1, Math.floor(t.currentTime * 1e3)),
        sessionAnchorHz: e.sessionAnchorHz,
        previousSmoothedRootHz: e.materialSmoothedRootHz ?? null,
        rawLiveTargetHz: clampNum(__XenBassGrid.quantizeRFL(i.getCurrentRootHzRef.current()), 27.5, 3520),
        stepSec: Ie,
        densityScale: B.densityScale,
        gainBase: 1,
        stableLaneBlend: 1,
        legacyBlend: 0
      }),
      dt = await dbe({
        entryId: n.id,
        buffer: l,
        loopStartSec: I,
        loopEndSec: E,
        desiredLoopDurationSec: M,
        sourceOffsetSec: tt.plan.sourceOffsetSec,
        playbackRate: tt.plan.playbackRate,
        volume: i.volumeRef.current,
        leadSec: Ue,
        requestedAtMs: typeof performance < "u" ? performance.now() : Date.now()
      });
    if (!alive()) return cancelled();
    if (dt.owned) {
      __f49AllowRFLProbe(o, t, "grain-window") &&
        Fn(o.trafficRef?.current, {
          subsystem: "root-follow",
          kind: "grain-window",
          audioNowSec: t.currentTime,
          detail: {
            mode: "flowing",
            entryId: n.id,
            routing: "xnc-resident-rfl-direct-state",
            reason: dt.reason ?? null,
            playbackRate: tt.plan.playbackRate,
            targetHz: tt.plan.targetHz,
            sourceOffsetSec: tt.plan.sourceOffsetSec
          }
        });
      const gt = Ve + Ie,
        Te = Math.max(A ? 8 : 16, Math.min(250, Ie * 500));
      return {
        nextSliceStart: gt,
        sessionAnchorHz: tt.sessionAnchorHz,
        materialSmoothedRootHz: tt.materialSmoothedRootHz,
        delayMs: Te
      };
    }
  }
  const _ =
      fractionalBars && M < 0.25 ? "legacy" : (e.rootFollowPolicy?.voiceEngineMode ?? "legacy"),
    G = wye(_),
    j = G === "worklet-granular-primary-candidate",
    N = G === "worklet-stable-lane-primary-audition",
    W = G === "worklet-stable-lane-pilot" || N,
    V = G === "worklet-granular-pilot" || W || j,
    U = G === "worklet-buffer-shadow",
    H = G === "worklet-granular-shadow" || U || V;
  _ !== G &&
    Fn(o.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "worklet-material-engine-demoted",
      audioNowSec: t.currentTime,
      detail: {
        requestedRootFollowVoiceEngineMode: _,
        safeRootFollowVoiceEngineMode: G,
        reason:
          "electron-browser-reference-restore-keeps-worklet-auditions-out-of-default-material-path"
      }
    });
  const q = Rye(G) ? dW(bye(t)) : Pye,
    K = W
      ? Cye({
          stableLanePlanAcked: q.stableLanePlanAcked,
          stableLaneBufferAcked: q.stableLaneBufferAcked,
          stableLaneRenderedFrameCount: q.stableLaneRenderedFrameCount,
          stableLaneRenderedFrameDelta: q.stableLaneRenderedFrameDelta,
          stableLaneActiveRenderQuantumCount: q.stableLaneActiveRenderQuantumCount,
          activeRenderQuantumCount: q.activeRenderQuantumCount,
          lastStableLaneFrameAdvanceAtMs: q.lastStableLaneFrameAdvanceAtMs,
          processLoopActive: q.processLoopActive,
          processorErrorCount: q.processorErrorCount,
          lastMessageAtMs: q.lastMessageAtMs,
          lastStableLaneAckAtMs: q.lastStableLaneAckAtMs,
          primaryAudition: N
        })
      : Iye,
    Y = j && q.pilotHealth === "pilot-ready" && q.granularAccepted > 0 && q.granularBufferAvailable,
    J = ate({
      stableLaneEnabled: W,
      stableLaneProven: K.stableLaneProven,
      stableLaneReliefReady: K.stableLaneReliefReady,
      stableLaneWarmupReason: K.stableLaneWarmupReason,
      fallbackReason: K.fallbackReason,
      primaryCandidateCanMuteLegacy: Y,
      stableLanePrimaryAuditionReady: N && K.stableLaneProven && K.legacyBlend <= 0.001
    }),
    Z =
      W && K.legacyBlend < 0.999
        ? (() => {
            const Ie = t.createGain();
            return (
              (Ie.gain.value = 1),
              typeof Ie.gain.setTargetAtTime == "function"
                ? Ie.gain.setTargetAtTime(K.legacyBlend, t.currentTime, 0.055)
                : (Ie.gain.value = K.legacyBlend),
              Ie.connect(o.gainRef.current),
              d(Ie),
              Fn(o.trafficRef?.current, {
                subsystem: "root-follow",
                kind: "worklet-stable-lane-blend",
                audioNowSec: t.currentTime,
                detail: {
                  legacyBlend: K.legacyBlend,
                  stableLaneBlend: K.stableLaneBlend,
                  stableLaneProven: K.stableLaneProven,
                  stableLaneReliefReady: K.stableLaneReliefReady,
                  stableLaneWarmupReason: K.stableLaneWarmupReason,
                  stableLaneFallbackReason: K.fallbackReason,
                  stableLaneRenderedFrameCount: q.stableLaneRenderedFrameCount,
                  stableLaneRenderedFrameDelta: q.stableLaneRenderedFrameDelta,
                  stableLaneActiveRenderQuantumCount: q.stableLaneActiveRenderQuantumCount,
                  activeRenderQuantumCount: q.activeRenderQuantumCount,
                  lastStableLaneFrameAdvanceAtMs: q.lastStableLaneFrameAdvanceAtMs,
                  rootFollowVoiceEngineMode: G,
                  requestedRootFollowVoiceEngineMode: _,
                  legacyReliefGate: J,
                  legacyReliefGateSource:
                    J === "stable-lane-primary-audition"
                      ? "stable-lane-primary-audition"
                      : J === "stable-lane-sustained-relief"
                        ? "stable-lane-sustained-relief"
                        : J === "stable-lane-warmup"
                          ? "stable-lane-warmup"
                          : J === "stable-lane-fallback"
                            ? "stable-lane-fallback"
                            : "no-relief",
                  stableLanePlanAcked: q.stableLanePlanAcked,
                  stableLaneBufferAcked: q.stableLaneBufferAcked
                }
              }),
              Ie
            );
          })()
        : o.gainRef.current,
    te = Z ? v3(t, Z) : null;
  te
    ? (te.drosselnWalzeBedOnly(),
      te.setElasticGain(Math.max(1e-4, Math.min(0.32, i.volumeRef.current * 0.92)), 0.038))
    : lbe(t)?.drosseln();
  const X = te ? te.getElasticDestination() : Z;
  let Q = Math.max(1, Math.floor(t.currentTime * 1e3)),
    ne = null,
    ee =
      H && !W
        ? Gbe({
            mode: O.qualityMode === "fragment" ? "fragment" : "flowing",
            entryId: n.id,
            audioNowSec: t.currentTime,
            transportAnchorSec: v,
            desiredLoopDurationSec: M,
            sourceDurationSec: F,
            loopStartSec: I,
            loopEndSec: E,
            envelope: B,
            settings: O,
            hasSampleBufferTransfer: U || V,
            activeAudioPath: V
          })
        : null;
  const ie =
      U || (V && !W)
        ? B3({
            entryId: n.id,
            audioNowSec: t.currentTime,
            buffer: l,
            loopStartSec: I,
            loopEndSec: E
          })
        : null,
    de = W ? Wbe({ entryId: n.id, buffer: l, loopStartSec: I, loopEndSec: E }) : null,
    oe = W
      ? () => {
          const Ie = Math.max(512, Math.ceil((E - I) * Math.max(1, l.sampleRate || 44100)));
          return B3({
            entryId: n.id,
            audioNowSec: t.currentTime,
            buffer: l,
            loopStartSec: I,
            loopEndSec: E,
            maxTransferFrames: Ie,
            diagnosticStats: !1
          });
        }
      : null;
  if (
    (U && ie && hye({ ctx: t, audioNowSec: t.currentTime, transfer: ie, trafficRef: o.trafficRef }),
    O.qualityMode !== "fragment")
  ) {
    const Ie = O.leadMs / 1e3,
      Qe = O.stepMs / 1e3,
      Ne = O.windowMs / 1e3,
      Ue = O.startLeadMs / 1e3,
      Ye = Math.max(t.currentTime + Ue, v);
    let Ve = Math.max(e.nextSliceStart, rs({ transportAnchor: v, stepSec: Qe, earliestStart: Ye }));
    (Ve < t.currentTime - Ne &&
      (Ve = rs({ transportAnchor: v, stepSec: Qe, earliestStart: t.currentTime + Ue })),
      (Ve = W2({
        ctx: t,
        refs: o,
        nextSliceStart: Ve,
        transportAnchor: v,
        sliceStepSec: Qe,
        minimumLeadInSec: Ue,
        mode: "flowing",
        envelope: B
      })));
    let tt = e.sessionAnchorHz,
      dt = e.materialSmoothedRootHz ?? null;
    if (W) {
      const ut = V2({
        liveTempoBpm: __lfBpm,
        ctx: t,
        entryId: n.id,
        loopStart: I,
        loopEnd: E,
        sourceDuration: F,
        desiredLoopDur: M,
        transportAnchor: v,
        planSequence: Q++,
        sessionAnchorHz: tt,
        previousSmoothedRootHz: dt,
        rawLiveTargetHz: clampNum(__XenBassGrid.quantizeRFL(i.getCurrentRootHzRef.current()), 27.5, 3520),
        stepSec: Qe,
        densityScale: B.densityScale,
        gainBase: K.stableLaneProven ? 0.058 : 0.042,
        stableLaneBlend: K.stableLaneBlend,
        legacyBlend: K.legacyBlend
      });
      ((ne = ut.plan),
        (tt = ut.sessionAnchorHz),
        (dt = ut.materialSmoothedRootHz),
        Fn(o.trafficRef?.current, {
          subsystem: "root-follow",
          kind: "worklet-shadow-bridge",
          audioNowSec: t.currentTime,
          detail: {
            mode: "flowing-state-plan",
            source: "root-follow-material-renderer",
            eventType: "worklet-stable-lane-state-plan",
            planSequence: ne.planSequence,
            targetHz: ne.targetHz,
            anchorHz: ne.anchorHz,
            playbackRate: ne.playbackRate,
            densityScale: ne.densityScale,
            stableLaneBlend: ne.stableLaneBlend,
            legacyBlend: ne.legacyBlend,
            stableLaneProven: K.stableLaneProven,
            stableLaneReliefReady: K.stableLaneReliefReady,
            stableLaneWarmupReason: K.stableLaneWarmupReason,
            stableLaneFallbackReason: K.fallbackReason,
            stableLaneRenderedFrameCount: q.stableLaneRenderedFrameCount,
            stableLaneRenderedFrameDelta: q.stableLaneRenderedFrameDelta,
            stableLaneActiveRenderQuantumCount: q.stableLaneActiveRenderQuantumCount,
            activeRenderQuantumCount: q.activeRenderQuantumCount,
            lastStableLaneFrameAdvanceAtMs: q.lastStableLaneFrameAdvanceAtMs
          }
        }));
    }
    c = 1200;
    const gt = Math.min(t.currentTime + Ie, w),
      Ge = [];
    for (; Ve < gt;) {
      const ut = w3(Ve - v, M),
        at = Math.max(0.001, M - ut),
        qe = Math.max(0.001, w - Ve),
        mt = Math.min(Ne, at, qe),
        It = clampNum(__XenBassGrid.quantizeRFL(i.getCurrentRootHzRef.current()), 27.5, 3520),
        Ct = R3({
          liveTempoBpm: __lfBpm,
          buffer: l,
          currentTimeSec: t.currentTime,
          mode: "flowing",
          windowStartSec: Ve,
          windowDurationSec: mt,
          transportAnchorSec: v,
          desiredLoopDurationSec: M,
          loopStartSec: I,
          loopEndSec: E,
          previousSmoothedRootHz: dt,
          rawTargetHz: It,
          entryRootHz: n.rootHz ?? null,
          sessionAnchorHz: tt,
          stepSec: Qe,
          tuning: T,
          minimumScheduleLeadSec: Math.min(0.018, Math.max(0.004, Qe * 0.5)),
          crisis: {
            densityScale: B.densityScale,
            densityReduction: B.densityReduction,
            lateGrainStrategy: B.lateGrainStrategy,
            staleWindowMs: B.staleWindowMs
          },
          impulse: A
            ? {
                globalSlot: A.globalSlot,
                cycleSlotIndex: A.cycleSlotIndex,
                counterIndex: A.counterIndex,
                counterDiv: A.policy.counterDiv,
                cycleDiv: A.policy.cycleDiv,
                slotStartSec: A.slotStartSec,
                slotEndSec: A.slotEndSec,
                rootFollowWindowStartSec: A.rootFollowWindowStartSec,
                rootFollowWindowEndSec: A.rootFollowWindowEndSec,
                rootFollowWindowDurSec: A.rootFollowWindowDurationSec,
                clockMode: A.clockMode,
                sourceCycleDurSec: y,
                renderLoopDurSec: M,
                speedFactor: R,
                clockInterpretation: k
              }
            : null
        });
      if (!Ct) {
        Ve += Qe;
        continue;
      }
      ((dt = Ct.nextSmoothedRootHz), (tt = Ct.nextSessionAnchorHz));
      const St = Ct.targetHz,
        At = Ct.anchorHz,
        Et = { elasticRate: Ct.playbackRate },
        Se = Ct.slices[0],
        be = Se?.sourceOffsetSec ?? I,
        ve = Se?.sourceDurationSec ?? F;
      (Fn(o.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "render-window",
        audioNowSec: t.currentTime,
        detail: {
          mode: O.preset === "custom" ? "custom-live-anchor-slice" : "flowing-live-anchor-slice",
          targetHz: St,
          anchorHz: At,
          playbackRate: Et.elasticRate,
          windowStart: Ve,
          windowDur: mt,
          granular: {
            powerMode: O.powerMode,
            microDensity: O.microDensity,
            sourceSpread: O.sourceSpread,
            jitter: O.jitter,
            maxGrainsPerWindow: O.maxGrainsPerWindow,
            impulseRaster: A
              ? {
                  globalSlot: A.globalSlot,
                  cycleSlotIndex: A.cycleSlotIndex,
                  counterIndex: A.counterIndex,
                  counterDiv: A.policy.counterDiv,
                  cycleDiv: A.policy.cycleDiv,
                  slotStartSec: A.slotStartSec,
                  slotEndSec: A.slotEndSec,
                  rootFollowWindowStartSec: A.rootFollowWindowStartSec,
                  rootFollowWindowEndSec: A.rootFollowWindowEndSec,
                  rootFollowWindowDurSec: A.rootFollowWindowDurationSec,
                  clockMode: A.clockMode,
                  sourceCycleDurSec: y,
                  renderLoopDurSec: M,
                  renderFragmentDurSec: M,
                  speedFactor: R,
                  clockInterpretation: k
                }
              : null,
            crisis: {
              densityScale: B.densityScale,
              densityReduction: B.densityReduction,
              lateGrainStrategy: B.lateGrainStrategy,
              staleWindowMs: B.staleWindowMs
            }
          }
        }
      }),
        Fn(o.trafficRef?.current, {
          subsystem: "root-follow",
          kind: "retune-sample",
          audioNowSec: t.currentTime,
          detail: { targetHz: St, rawTargetHz: It, anchorHz: At, playbackRate: Et.elasticRate }
        }),
        ee &&
          F3(ee, {
            mode: "flowing",
            quality: "base",
            windowStartSec: Ve,
            windowDurationSec: mt,
            sourceOffsetSec: Math.max(I, Math.min(E - 0.02, be)),
            sourceDurationSec: Math.min(F, ve),
            playbackRate: Et.elasticRate,
            targetHz: St,
            anchorHz: At,
            densityScale: B.densityScale
          }),
        W &&
          (ne = {
            entryId: n.id,
            planSequence: Q++,
            loopStartSec: I,
            loopEndSec: E,
            sourceOffsetSec: Math.max(I, Math.min(E - 0.02, be)),
            playbackRate: Et.elasticRate,
            targetHz: St,
            anchorHz: At,
            gain:
              (K.stableLaneProven ? 0.062 : 0.055) * Math.max(0.35, Math.min(1, B.densityScale)),
            densityScale: B.densityScale,
            stableLaneBlend: K.stableLaneBlend,
            legacyBlend: K.legacyBlend
          }),
        Y
          ? Fn(o.trafficRef?.current, {
              subsystem: "root-follow",
              kind: "worklet-primary-candidate-mutes-legacy-slice",
              audioNowSec: t.currentTime,
              detail: {
                mode: "flowing",
                reason: "pilot-health-ready",
                legacyReliefGate: "granular-primary-health",
                stableLaneReliefReady: K.stableLaneReliefReady,
                stableLaneWarmupReason: K.stableLaneWarmupReason,
                stableLaneFallbackReason: K.fallbackReason,
                targetHz: St,
                anchorHz: At,
                playbackRate: Et.elasticRate,
                windowStart: Ve,
                windowDur: mt,
                pilotHealth: q
              }
            })
          : Q3({
                stableLaneEnabled: W,
                stableLaneReliefReady: K.stableLaneReliefReady,
                primaryCandidateCanMuteLegacy: Y
              })
            ? U3({
                refs: o,
                ctx: t,
                mode: "flowing",
                reason: "stable-lane-sustained-replaces-legacy-material-slice",
                targetHz: St,
                anchorHz: At,
                playbackRate: Et.elasticRate,
                windowStart: Ve,
                windowDur: mt,
                stableLaneBlend: K.stableLaneBlend,
                legacyBlend: K.legacyBlend,
                stableLaneReliefReady: K.stableLaneReliefReady,
                stableLaneRenderedFrameCount: q.stableLaneRenderedFrameCount,
                stableLaneRenderedFrameDelta: q.stableLaneRenderedFrameDelta,
                stableLaneActiveRenderQuantumCount: q.stableLaneActiveRenderQuantumCount,
                activeRenderQuantumCount: q.activeRenderQuantumCount,
                lastStableLaneFrameAdvanceAtMs: q.lastStableLaneFrameAdvanceAtMs
              })
            : f
              ? Ge.push({
                  plan: Ct,
                  request: {
                    entryId: n.id,
                    buffer: l,
                    plan: Ct,
                    audioNowSec: t.currentTime,
                    requestedAtMs: typeof performance < "u" ? performance.now() : Date.now(),
                    volume: i.volumeRef.current
                  }
                })
              : oy({
                  ctx: t,
                  destination: X,
                  buffer: l,
                  plan: Ct,
                  registerNode: d,
                  registerGrain: p
                }),
        (Ve += Qe));
    }
    for (let ut = 0; ut < Ge.length; ut += 8) {
      const at = Ge.slice(ut, ut + 8),
        qe = t.currentTime,
        mt = typeof performance < "u" ? performance.now() : Date.now(),
        It = await M3(at.map((Ct) => ({ ...Ct.request, audioNowSec: qe, requestedAtMs: mt })));
      if (!alive()) return cancelled();
      for (let Ct = 0; Ct < at.length; Ct++) {
        const St = at[Ct],
          At = It[Ct] ?? { owned: !1, reason: "missing-native-result" };
        At.owned
          ? (String(At.reason ?? "").startsWith("xnc-resident-rfl-owned") ||
              k3({
                ctx: t,
                forgeSend: i.getForgeSendRef.current(),
                volume: i.volumeRef.current,
                buffer: l,
                plan: St.plan,
                registerNode: d
              }),
            __f49AllowRFLProbe(o, t, "grain-window") &&
              Fn(o.trafficRef?.current, {
                subsystem: "root-follow",
                kind: "grain-window",
                audioNowSec: t.currentTime,
                detail: {
                  mode: "flowing",
                  entryId: n.id,
                  routing: String(At.reason ?? "").startsWith("xnc-resident-rfl-owned")
                    ? "xnc-resident-rfl"
                    : "native-rhythm+browser-forge-aux",
                  reason: At.reason ?? null
                }
              }))
          : oy({
              ctx: t,
              destination: X,
              buffer: l,
              plan: St.plan,
              registerNode: d,
              registerGrain: p
            });
      }
    }
    W && ne && de && oe
      ? W3({
          ctx: t,
          audioNowSec: t.currentTime,
          transferIdentity: de,
          createTransfer: oe,
          lanePlan: ne,
          trafficRef: o.trafficRef
        })
      : ee &&
        ee.windows.length > 0 &&
        (V && ie
          ? H3({
              ctx: t,
              audioNowSec: t.currentTime,
              transfer: ie,
              plan: ee,
              trafficRef: o.trafficRef
            })
          : G3({ ctx: t, audioNowSec: t.currentTime, plan: ee, trafficRef: o.trafficRef }));
    const Te = A ? 8 : 16,
      rt = A ? Math.min(Ie, 0.06) : Ie,
      lt = Math.max(Te, Math.min(250, (Ve - t.currentTime - rt) * 1e3));
    return { nextSliceStart: Ve, sessionAnchorHz: tt, materialSmoothedRootHz: dt, delayMs: lt };
  }
  const ue = O.leadMs / 1e3,
    fe = O.stepMs / 1e3,
    he = O.windowMs / 1e3,
    re = O.startLeadMs / 1e3,
    le = Math.max(t.currentTime + re, v);
  let Ae = Math.max(e.nextSliceStart, rs({ transportAnchor: v, stepSec: fe, earliestStart: le }));
  (Ae < t.currentTime - he &&
    (Ae = rs({ transportAnchor: v, stepSec: fe, earliestStart: t.currentTime + re })),
    (Ae = W2({
      ctx: t,
      refs: o,
      nextSliceStart: Ae,
      transportAnchor: v,
      sliceStepSec: fe,
      minimumLeadInSec: re,
      mode: "fragment",
      envelope: B
    })));
  let ce = e.sessionAnchorHz,
    ge = e.materialSmoothedRootHz ?? null;
  if (W) {
    const Ie = V2({
      liveTempoBpm: __lfBpm,
      ctx: t,
      entryId: n.id,
      loopStart: I,
      loopEnd: E,
      sourceDuration: F,
      desiredLoopDur: M,
      transportAnchor: v,
      planSequence: Q++,
      sessionAnchorHz: ce,
      previousSmoothedRootHz: ge,
      rawLiveTargetHz: clampNum(__XenBassGrid.quantizeRFL(i.getCurrentRootHzRef.current()), 27.5, 3520),
      stepSec: fe,
      densityScale: B.densityScale,
      gainBase: K.stableLaneProven ? 0.052 : 0.038,
      stableLaneBlend: K.stableLaneBlend,
      legacyBlend: K.legacyBlend
    });
    ((ne = Ie.plan),
      (ce = Ie.sessionAnchorHz),
      (ge = Ie.materialSmoothedRootHz),
      Fn(o.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "worklet-shadow-bridge",
        audioNowSec: t.currentTime,
        detail: {
          mode: "fragment-state-plan",
          source: "root-follow-material-renderer",
          eventType: "worklet-stable-lane-state-plan",
          planSequence: ne.planSequence,
          targetHz: ne.targetHz,
          anchorHz: ne.anchorHz,
          playbackRate: ne.playbackRate,
          densityScale: ne.densityScale,
          stableLaneBlend: ne.stableLaneBlend,
          legacyBlend: ne.legacyBlend
        }
      }));
  }
  c = 1200;
  const Ce = Math.min(t.currentTime + ue, w),
    Re = [];
  for (; Ae < Ce;) {
    const Ie = clampNum(__XenBassGrid.quantizeRFL(i.getCurrentRootHzRef.current()), 27.5, 3520),
      Qe = Math.min(he, M, Math.max(0.001, w - Ae)),
      Ne = R3({
        liveTempoBpm: __lfBpm,
        buffer: l,
        currentTimeSec: t.currentTime,
        mode: "fragment",
        windowStartSec: Ae,
        windowDurationSec: Qe,
        transportAnchorSec: v,
        desiredLoopDurationSec: M,
        loopStartSec: I,
        loopEndSec: E,
        previousSmoothedRootHz: ge,
        rawTargetHz: Ie,
        entryRootHz: n.rootHz ?? null,
        sessionAnchorHz: ce,
        stepSec: fe,
        tuning: T,
        minimumScheduleLeadSec: 0.006,
        crisis: {
          densityScale: B.densityScale,
          densityReduction: B.densityReduction,
          lateGrainStrategy: B.lateGrainStrategy,
          staleWindowMs: B.staleWindowMs
        },
        impulse: A
          ? {
              globalSlot: A.globalSlot,
              cycleSlotIndex: A.cycleSlotIndex,
              counterIndex: A.counterIndex,
              counterDiv: A.policy.counterDiv,
              cycleDiv: A.policy.cycleDiv,
              slotStartSec: A.slotStartSec,
              slotEndSec: A.slotEndSec,
              rootFollowWindowStartSec: A.rootFollowWindowStartSec,
              rootFollowWindowEndSec: A.rootFollowWindowEndSec,
              rootFollowWindowDurSec: A.rootFollowWindowDurationSec,
              clockMode: A.clockMode,
              sourceCycleDurSec: y,
              renderLoopDurSec: M,
              speedFactor: R,
              clockInterpretation: k
            }
          : null
      });
    if (!Ne) {
      Ae += fe;
      continue;
    }
    ((ge = Ne.nextSmoothedRootHz), (ce = Ne.nextSessionAnchorHz));
    const Ue = Ne.targetHz,
      Ye = Ne.anchorHz,
      Ve = { elasticRate: Ne.playbackRate };
    (__f49AllowRFLProbe(o, t, "grain-window") &&
      Fn(o.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "grain-window",
        audioNowSec: t.currentTime,
        detail: {
          mode: O.preset === "custom" ? "custom-fragment" : "grainy",
          targetHz: Ue,
          rawTargetHz: Ie,
          anchorHz: Ye,
          playbackRate: Ve.elasticRate,
          windowStart: Ae,
          windowDur: Math.min(he, M, Math.max(0.001, w - Ae)),
          granular: {
            powerMode: O.powerMode,
            microDensity: O.microDensity,
            sourceSpread: O.sourceSpread,
            jitter: O.jitter,
            maxGrainsPerWindow: O.maxGrainsPerWindow,
            impulseRaster: A
              ? {
                  globalSlot: A.globalSlot,
                  cycleSlotIndex: A.cycleSlotIndex,
                  counterIndex: A.counterIndex,
                  counterDiv: A.policy.counterDiv,
                  cycleDiv: A.policy.cycleDiv,
                  slotStartSec: A.slotStartSec,
                  slotEndSec: A.slotEndSec,
                  rootFollowWindowStartSec: A.rootFollowWindowStartSec,
                  rootFollowWindowEndSec: A.rootFollowWindowEndSec,
                  rootFollowWindowDurSec: A.rootFollowWindowDurationSec,
                  clockMode: A.clockMode,
                  sourceCycleDurSec: y,
                  renderLoopDurSec: M,
                  renderFragmentDurSec: M,
                  speedFactor: R,
                  clockInterpretation: k
                }
              : null,
            crisis: {
              densityScale: B.densityScale,
              densityReduction: B.densityReduction,
              lateGrainStrategy: B.lateGrainStrategy,
              staleWindowMs: B.staleWindowMs
            }
          }
        }
      }),
      Fn(o.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "retune-sample",
        audioNowSec: t.currentTime,
        detail: { targetHz: Ue, rawTargetHz: Ie, anchorHz: Ye, playbackRate: Ve.elasticRate }
      }),
      ee &&
        F3(ee, {
          mode: "fragment",
          quality: "fragment",
          windowStartSec: Ae,
          windowDurationSec: Math.min(he, M, Math.max(0.001, w - Ae)),
          sourceOffsetSec: I,
          sourceDurationSec: F,
          playbackRate: Ve.elasticRate,
          targetHz: Ue,
          anchorHz: Ye,
          densityScale: B.densityScale
        }),
      W &&
        (ne = {
          entryId: n.id,
          planSequence: Q++,
          loopStartSec: I,
          loopEndSec: E,
          sourceOffsetSec: I,
          playbackRate: Ve.elasticRate,
          targetHz: Ue,
          anchorHz: Ye,
          gain: (K.stableLaneProven ? 0.056 : 0.048) * Math.max(0.35, Math.min(1, B.densityScale)),
          densityScale: B.densityScale,
          stableLaneBlend: K.stableLaneBlend,
          legacyBlend: K.legacyBlend
        }),
      Y
        ? Fn(o.trafficRef?.current, {
            subsystem: "root-follow",
            kind: "worklet-primary-candidate-mutes-legacy-slice",
            audioNowSec: t.currentTime,
            detail: {
              mode: "fragment",
              reason: "pilot-health-ready",
              legacyReliefGate: "granular-primary-health",
              stableLaneReliefReady: K.stableLaneReliefReady,
              stableLaneWarmupReason: K.stableLaneWarmupReason,
              stableLaneFallbackReason: K.fallbackReason,
              targetHz: Ue,
              anchorHz: Ye,
              playbackRate: Ve.elasticRate,
              windowStart: Ae,
              windowDur: Math.min(he, M, Math.max(0.001, w - Ae)),
              pilotHealth: q
            }
          })
        : Q3({
              stableLaneEnabled: W,
              stableLaneReliefReady: K.stableLaneReliefReady,
              primaryCandidateCanMuteLegacy: Y
            })
          ? U3({
              refs: o,
              ctx: t,
              mode: "fragment",
              reason: "stable-lane-sustained-replaces-legacy-material-slice",
              targetHz: Ue,
              anchorHz: Ye,
              playbackRate: Ve.elasticRate,
              windowStart: Ae,
              windowDur: Math.min(he, M, Math.max(0.001, w - Ae)),
              stableLaneBlend: K.stableLaneBlend,
              legacyBlend: K.legacyBlend,
              stableLaneReliefReady: K.stableLaneReliefReady,
              stableLaneRenderedFrameCount: q.stableLaneRenderedFrameCount,
              stableLaneRenderedFrameDelta: q.stableLaneRenderedFrameDelta,
              stableLaneActiveRenderQuantumCount: q.stableLaneActiveRenderQuantumCount,
              activeRenderQuantumCount: q.activeRenderQuantumCount,
              lastStableLaneFrameAdvanceAtMs: q.lastStableLaneFrameAdvanceAtMs
            })
          : f
            ? Re.push({
                plan: Ne,
                request: {
                  entryId: n.id,
                  buffer: l,
                  plan: Ne,
                  audioNowSec: t.currentTime,
                  requestedAtMs: typeof performance < "u" ? performance.now() : Date.now(),
                  volume: i.volumeRef.current
                }
              })
            : oy({
                ctx: t,
                destination: X,
                buffer: l,
                plan: Ne,
                registerNode: d,
                registerGrain: p
              }),
      (Ae += fe));
  }
  for (let Ie = 0; Ie < Re.length; Ie += 8) {
    const Qe = Re.slice(Ie, Ie + 8),
      Ne = t.currentTime,
      Ue = typeof performance < "u" ? performance.now() : Date.now(),
      Ye = await M3(Qe.map((Ve) => ({ ...Ve.request, audioNowSec: Ne, requestedAtMs: Ue })));
    if (!alive()) return cancelled();
    for (let Ve = 0; Ve < Qe.length; Ve++) {
      const tt = Qe[Ve],
        dt = Ye[Ve] ?? { owned: !1, reason: "missing-native-result" };
      dt.owned
        ? (String(dt.reason ?? "").startsWith("xnc-resident-rfl-owned") ||
            k3({
              ctx: t,
              forgeSend: i.getForgeSendRef.current(),
              volume: i.volumeRef.current,
              buffer: l,
              plan: tt.plan,
              registerNode: d
            }),
          __f49AllowRFLProbe(o, t, "grain-window") &&
            Fn(o.trafficRef?.current, {
              subsystem: "root-follow",
              kind: "grain-window",
              audioNowSec: t.currentTime,
              detail: {
                mode: "fragment",
                entryId: n.id,
                routing: String(dt.reason ?? "").startsWith("xnc-resident-rfl-owned")
                  ? "xnc-resident-rfl"
                  : "native-rhythm+browser-forge-aux",
                reason: dt.reason ?? null
              }
            }))
        : oy({
            ctx: t,
            destination: X,
            buffer: l,
            plan: tt.plan,
            registerNode: d,
            registerGrain: p
          });
    }
  }
  W && ne && de && oe
    ? W3({
        ctx: t,
        audioNowSec: t.currentTime,
        transferIdentity: de,
        createTransfer: oe,
        lanePlan: ne,
        trafficRef: o.trafficRef
      })
    : ee &&
      ee.windows.length > 0 &&
      (V && ie
        ? H3({
            ctx: t,
            audioNowSec: t.currentTime,
            transfer: ie,
            plan: ee,
            trafficRef: o.trafficRef
          })
        : G3({ ctx: t, audioNowSec: t.currentTime, plan: ee, trafficRef: o.trafficRef }));
  const se = A ? 8 : 16,
    xe = A ? Math.min(ue, 0.06) : ue,
    Be = Math.max(se, Math.min(250, (Ae - t.currentTime - xe) * 1e3));
  return { nextSliceStart: Ae, sessionAnchorHz: ce, materialSmoothedRootHz: ge, delayMs: Be };
}
const K3 = 0.005,
  pM = 1e-4,
  q2 = 0.0035;
function hM(e, t = pM) {
  const n = finiteOr(e, t);
  return Math.max(pM, n);
}
function Jp(e, t, n) {
  const r = finiteOr(t, e.currentTime),
    a = Math.max(0, finiteOr(n, 0));
  return e.currentTime <= r + a;
}
function fW(e) {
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
function sL(e) {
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
function lL(e) {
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
function VS(e) {
  return { version: 1, requiresBlobUrlWorkletLoading: !0, ...e, notes: [...e.notes] };
}
VS({
  laneId: "root-follow-direct",
  backend: "main-thread-pooled",
  preservesMainThreadReferencePath: !0,
  sampleAccurateSchedulingTarget: !0,
  stableLaneClockContract: "shared-audio-time",
  migrationStage: "main-thread-pool-active",
  notes: [
    "The existing activeSynthVoices map remains the reference; the optional main-thread pool may represent Root Follow direct/synth duplicates through active voices without replacing sample/material/granular paths.",
    "Root Follow density, late-grain, and stale policies provide the shadow plan and optional main-thread pool with the same admission/stale decisions.",
    "Blob-URL Worklet loading remains an explicit artifact contract because of single-file HTML."
  ]
});
VS({
  laneId: "root-follow-direct",
  backend: "audio-worklet-candidate",
  preservesMainThreadReferencePath: !0,
  sampleAccurateSchedulingTarget: !0,
  stableLaneClockContract: "shared-audio-time",
  migrationStage: "worklet-shadow",
  notes: [
    "Worklet Shadow Bridge loads a silent Root Follow direct/synth probe Worklet via Blob URL without replacing the Legacy or main-thread-pool audio path.",
    "The Shadow Bridge port receives only render-plan, policy, and voice-pool diagnostic data; no material/sample/granular buffers are transferred at this stage.",
    "Single-file HTML and file:// contexts remain fail-open: if Blob-URL AudioWorklet is unavailable, the main-thread reference path remains audible."
  ]
});
const Tye = 1.5,
  Lye = 0.002;
function Bye(e) {
  const { now: t, activeSynthVoices: n } = e;
  for (const [r, a] of n.entries()) a.endTime < t - 0.08 && n.delete(r);
}
function Dye(e) {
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
    a.frequencyTargets.forEach((s) => {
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
function Nye(e) {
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
VS({
  laneId: "root-follow-material",
  backend: "audio-worklet-candidate",
  preservesMainThreadReferencePath: !0,
  sampleAccurateSchedulingTarget: !0,
  stableLaneClockContract: "shared-audio-time",
  migrationStage: "worklet-granular-shadow-plan",
  notes: [
    "Root Follow material/granular windows are mirrored as a silent Worklet render plan; the audible material path remains Legacy.",
    "This stage does not yet transfer AudioBuffer/sample blocks and does not activate a granular Worklet sound body.",
    "The plan contains window times, source offsets, playback rate, crisis/density/stale metadata, and serves the later sample-elastic Worklet contract."
  ]
});
VS({
  laneId: "root-follow-material",
  backend: "audio-worklet-candidate",
  preservesMainThreadReferencePath: !0,
  sampleAccurateSchedulingTarget: !0,
  stableLaneClockContract: "shared-audio-time",
  migrationStage: "worklet-buffer-shadow-transfer",
  notes: [
    "Root Follow material/granular gets a bounded sample/buffer transfer shadow in addition to the render plan: only small copied windows go into the Worklet.",
    "The original AudioBuffer is not transferred; the audible material path remains Legacy and activeAudioPath remains false.",
    "This stage validates buffer identity, channel statistics, transfer size, and the Blob-URL Worklet postMessage contract before any active sample-elastic Worklet."
  ]
});
VS({
  laneId: "root-follow-material",
  backend: "audio-worklet-active",
  preservesMainThreadReferencePath: !0,
  sampleAccurateSchedulingTarget: !0,
  stableLaneClockContract: "shared-audio-time",
  migrationStage: "dual-path-a-b",
  notes: [
    "Root Follow material/granular gets a small active sample-elastic pilot from bounded buffer windows in the Worklet.",
    "The Legacy material path remains audible as reference/fallback; the pilot is additive and not the complete sample-elastic replacement.",
    "This stage validates active buffer playback, envelope, playback rate, and the Blob-URL Worklet contract before a replacing granular Worklet."
  ]
});
function Oye(e) {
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
    T;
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
function bW(e, t = []) {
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
function yW(e, t) {
  const n =
    typeof t?.instrumentPresetOverride == "string" ? String(t.instrumentPresetOverride) : null;
  return n && n.trim() ? n : e.instrumentPreset;
}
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
function Wye(e) {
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
function vW(e) {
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
function qye(e) {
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
function Qye(e) {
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
function Uye(e) {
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
