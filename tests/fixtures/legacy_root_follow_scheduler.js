// Frozen before TS-MOD-37 from 02_rfl_worklet.js and 03b_rfl_pattern_and_sample_playback.js. Do not edit.
function Fbe() {
  return {
    transportAnchor: null,
    nextSliceStart: null,
    sessionAnchorHz: null,
    materialSmoothedRootHz: null,
    quantizedRootHz: null,
    quantizedRootAcceptSec: null,
    globalSlotCounter: 0,
  };
}

function T1(e) {
  e.transportAnchor = null;
  e.nextSliceStart = null;
  e.sessionAnchorHz = null;
  e.materialSmoothedRootHz = null;
  e.quantizedRootHz = null;
  e.quantizedRootAcceptSec = null;
  e.globalSlotCounter = 0;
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
  getAudioPressureBias: k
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
          Sp(g));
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
          return holdRootUnderPressure({
            liveHz: ne,
            nowSec: G.currentTime,
            anchorSec: X,
            bpm: o,
            pressureBias: Q,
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
          if (((E.current.globalSlotCounter = he.globalSlot), !he.audible)) {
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
            Ae = holdPressure(le, G.currentTime, B.current),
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
            stage: ce.onGrid ? "scheduler-tick-quantized-fallback" : "scheduler-tick"
          }),
            (g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
            (g.lifecycleProbeRef.current = Bb()));
          const Re = E.current.nextSliceStart,
            se =
              H && _
                ? await renderRflSynth({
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
                    audioPressureBias: Ae
                  })
                : await renderRflMaterial({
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
            ((g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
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
            j2({ token: U, loopId: T.id, audioNowSec: G.currentTime, stage: "cleanup" }),
            (g.lifecycleProbeRef = g.lifecycleProbeRef ?? { current: null }),
            (g.lifecycleProbeRef.current = Bb()),
            (B.current.holdUntilSec = 0),
            (B.current.heldPressure = 0),
            T1(E.current),
            Sp(g));
        }
      );
    }, [e, t, n, r, a, o, i, d, p, f, b, __rasterMuted, M, k]));
}
