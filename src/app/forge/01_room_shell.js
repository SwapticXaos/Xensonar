/**
 * Spectral Forge — Shared Room Shell State & Navigation Primitives
 *
 * Part of js-010-main-bundle. Defines Forge room view modes, cross-room handoff
 * state, and shared shell layout configuration.
 */

/* NATIVE-OFF-01: the B5 protected-drum diagnostic (?bdrumB5=…) was removed; its beat ownership is always off */
const __xenB5Off = Object.freeze({
  mode: "off",
  status: "off",
  ownsBeatRef: Object.freeze({ current: !1 }),
  message: "B5 off"
});
/* INSTALL-HUM-01: the continuous Mycelium hum (root, ball and node tones of the private installation graph) can be muted on its own.
   Visuals, topology and the Residents keep running. One small in-memory owner read by the Nodal header and the room shell; not saved (hum is on after a reload). */
/* "More choices here" (Main Room, Harmonic System): after the Nodal Center has opened in Art Installation, bring the Resident controls into view. */
function __xenScrollToResidentControls() {
  let tries = 0;
  const look = () => {
    const target = document.querySelector("[data-installation-resident-controls]");
    if (target) {
      target.scrollIntoView({ block: "center", behavior: "auto" });
      return;
    }
    if (++tries < 30) setTimeout(look, 100);
  };
  setTimeout(look, 60);
}
const __XenInstallationHum = (() => {
  let muted = false;
  const subs = new Set();
  return Object.freeze({
    get: () => muted,
    subscribe: (fn) => {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    set(value) {
      value = !!value;
      if (value === muted) return;
      muted = value;
      subs.forEach((fn) => fn());
    },
    toggle() {
      this.set(!muted);
    }
  });
})();
function REe() {
  const {
      room: e,
      setRoom: t,
      roomLeaveGuardRef: __xenRoomLeaveGuard,
      familyRequestedActive: n,
      setFamilyRequestedActive: r,
      spectralForgeEntryUploadState: a,
      xenpolarShortcutActive: o
    } = Yde(),
    [i, s] = P.useState(null),
    l = kke(),
    {
      finalOutputTrimRef: c,
      finalMixAnalyserRef: d,
      preFxTapAnalyserRef: p,
      postFxTapAnalyserRef: f,
      monitorTapAnalyserRef: b,
      audioTapScratchRef: g,
      liveMasteringRef: y,
      liveMasterBusRuntimeRefs: x,
      liveMasteringEnabled: A,
      setLiveMasteringEnabled: M,
      liveMasteringStrength: v,
      setLiveMasteringStrength: w,
      liveMasteringGlue: R,
      setLiveMasteringGlue: k,
      liveMasteringAir: I,
      setLiveMasteringAir: E,
      liveMasterMonitor: F,
      setLiveMasterMonitor: L,
      setAudioEventIntakeMonitor: B,
      audioEventIntakeMonitorRef: O,
      audioTapMonitor: T,
      setAudioTapMonitor: _
    } = l,
    G = null,
    j = hte();
  const __f447WaitAudioCommit = __f447UseAudioCommit(i);
  const [installationSoundEnabled, setInstallationSoundEnabled] = P.useState(!1),
    __installationHumMuted = P.useSyncExternalStore(
      __XenInstallationHum.subscribe,
      __XenInstallationHum.get,
      __XenInstallationHum.get
    );
  P.useEffect(() => {
    __setForgeWorkspaceVisible(e === "L3LAB");
  }, [e]);
  P.useEffect(() => {
    const sessionOff = () => {
      (Be(!1), setInstallationSoundEnabled(!1));
    };
    window.addEventListener("xensonar:mycelium-session-engaged", sessionOff);
    return () => window.removeEventListener("xensonar:mycelium-session-engaged", sessionOff);
  }, []);
  Vke({ audioBurstRuntime: j, room: e, audioCtx: i, audioEventIntakeMonitorRef: O });
  const {
      audioBurstRecorder: N,
      audioPairTherapistStatus: W,
      setAudioPairTherapistStatus: V,
      trafficRef: U
    } = j,
    [H, q] = P.useState(16),
    [K, Y] = P.useState(1),
    X = P.useRef(kte()),
    Q = P.useRef(null),
    ne = P.useRef(null),
    ee = P.useRef(() => {}),
    ue = QMe({ audioCtx: i, liveMasterBusRuntimeRefs: x, selectedForNormalDirect: !0 }),
    fe = JMe({
      audioCtx: i,
      liveMasterBusRuntimeRefs: x,
      getNoiseBuffer: () => xn.current.noiseBuffer
    }),
    re = P.useMemo(
      () =>
        kCe({
          browserEnabled: ue.enabled,
          browserState: ue.snapshot.state,
          browserOwnsLane: ue.snapshot.ownsLane
        }),
      [ue.enabled, ue.snapshot.state, ue.snapshot.ownsLane]
    );
  const le = P.useRef(ohe()),
    {
      metronomePulse: Ae,
      scheduleStableRhythmMetronomePulse: ce,
      clearStableRhythmMetronomeTimeouts: ge
    } = tEe(),
    Ce = Xfe(),
    Re = Abe(),
    se = Wpe(),
    {
      myzelEnabled: xe,
      setMyzelEnabled: Be,
      tParams: Ie,
      setTParams: Qe,
      myzelInterpreterMix: Ne,
      myzelCentralColorMixer: Ue,
      nodalDeviceMatrix: Ye,
      setNodalDeviceMatrix: Ve,
      myzelDriveEnabled: tt,
      keyboardWindowStamp: dt,
      setKeyboardWindowStamp: gt,
      myzelPattern: Ge,
      setMyzelPattern: Te,
      myzelPostFxGroup: rt,
      setMyzelPostFxGroup: lt,
      myzelPostFxDepth: ut,
      myzelPostFxParallel: at,
      myzelPostFxEnabled: qe,
      setMyzelPostFxEnabled: mt,
      myzelFollowForgeHandoff: It,
      setMyzelPostFxMonitor: Ct,
      myzelBallMode: St,
      setMyzelBallMode: At,
      myzelNodeMode: Et,
      setMyzelNodeMode: Se,
      myzelStep16ths: be,
      setMyzelStep16ths: ve,
      room3BodyEnabled: Je,
      setRoom3BodyEnabled: Oe,
      room3BodyControls: Xe,
      setRoom3BodyControls: it,
      myzelTopologyMode: Ze,
      setMyzelTopologyMode: st,
      myzelInstallationMix: ht,
      installationFieldConfig: ft,
      setInstallationFieldConfig: Ot,
      installationFieldConfigRef: un,
      selectedResidentId: Xt,
      residentAddFrequencySlider: hn,
      customResidentSoundPreset: fn,
      customResidentElasticPitch: Ut,
      savedResidentConstellations: He,
      installationSharedFieldActiveRef: _e,
      room3BodyEnabledRef: ot,
      room3BodyControlsRef: kt,
      myzelTopologyModeRef: Ke,
      myzelInstallationMixRef: Mt,
      myzelLegacyAudioRef: Fe,
      myzelInterpreterMixRef: pt,
      myzelCentralColorMixerRef: an,
      nodalDeviceMatrixRef: Pt,
      myzelPostFxRouterRef: Dn,
      myzelPostFxSendsRef: er,
      myzelPostFxConnectionsRef: tr,
      myzelPrimedYRef: yn,
      myzelPrimedSourceRef: Yt,
      topologyCanvasRef: Ca,
      topologyDragRef: ta,
      topologyRefs: Ir,
      setSystemState: Ja,
      myceliumSnapshotRef: ma,
      constellationStateRef: Oo,
      myceliumDroneAmountRef: cl,
      myceliumDroneModRef: ka,
      myzelLayerModRef: po,
      myzelGateRef: nr,
      myzelAudioFieldEnvelopeRef: li,
      myzelFieldSpaceBoostRef: Ss,
      semanticInteractionEnvelopeRef: xr,
      topologicalResonatorEnvelopeRef: pa,
      room3ModFieldRef: Ni,
      room3TimbreStateRef: ci,
      room3ModalStateRef: Na,
      room3BodyCurveRef: ul,
      topologyLoopErrorRef: ui,
      topologyLastStatusRef: vs,
      installationSharedFieldFlags: Oi
    } = se,
    {
      cursorHudHz: je,
      setCursorHudHz: Jt,
      cursorHudHzRef: Bt,
      cursorHudLastUpdateRef: An,
      focusCursorRef: Sn,
      focusCursorLastInputRef: na
    } = xke(),
    {
      gameCanvasRef: qt,
      gameRefs: Kr,
      gameActive: _i,
      setGameActive: wu,
      gameHud: Ru,
      setGameHud: As,
      xenpolarView: ho,
      setXenpolarView: Cu,
      arenaSeedStatus: xs,
      setArenaSeedStatus: zi,
      arenaInterpreterRef: sm,
      getArenaInterpreterSnapshot: ku,
      handleArenaSeedExport: fh,
      resonanzwandererStatus: Pu,
      resonanzwandererBusy: Iu,
      resonanzwandererCanExport: gh,
      handleResonanzwandererExportToXensonar: Pa,
      handleResonanzwandererExportToSpectralForge: Ms,
      handleResonanzwandererExportToSyntheticForge: Eu
    } = PY(),
    { nexusCanvasRef: dl, nexusArrowRef: bh, waveLaunchAtRef: Fu, waveImpactDecayRef: Tu } = Mke(),
    [ml] = P.useState(!1),
    Lu = gke(),
    { activeOvertoneMixer: lm, setActiveOvertoneMixer: cm } = Lu,
    {
      keyboardMirrorRef: Eg,
      activeGridLineFreqRef: Sh,
      activeGridLineSinceRef: vh,
      previousGridLineFreqRef: dm,
      previousGridLineAtRef: Fg,
      rootFollowInputTargetHzRef: Sc,
      resonanceKeyboardPitchLaneRef: Tg,
      keyboardWindowOffsetRef: ha,
      activeGridDragStepRef: Za,
      activeGridDragStartYRef: vc,
      activeGridDragBaseOffsetRef: Ah,
      activeGridDragMovedRef: xh
    } = s1e(),
    Mh = P.useMemo(sY, []),
    hl = __xenLive15OwnedRef(() =>
      Mte({
        ...wte,
        sourceMinOccupancyMs: Rte,
        silentHotPathSources: { wave: !0 },
        getExternalPressureBias: wk
      })
    ),
    {
      rhythmForgeDrumPatternRef: Lg,
      rhythmForgeBassPatternRef: Bg,
      rhythmForgeDrumBarIndexRef: Dg,
      rhythmForgeBassBarIndexRef: Ng,
      rhythmForgeSeedRef: wh,
      psyBassPatternRef: Og,
      psyBassBarIndexRef: Rh,
      bassClipPlaybackCacheRef: mm,
      bassClipBarRootRef: Bu
    } = MIe(),
    {
      activeScheduledTonesRef: eo,
      audioCtxRef: Lr,
      audioWarmupDoneRef: Ch,
      audioWarmupPromiseRef: kh,
      keyboardPitchAudioReadyLatchRef: Ph
    } = WCe(),
    {
      finalMixProbeRef: pm,
      collectiveMemoryFramesRef: Ih,
      collectiveMemoryWindowRef: ws,
      collectiveMemorySummaryRef: Eh,
      collectiveFxRef: Rs,
      collectiveMemorySendsRef: _memoryPortsRef,
      psychedelicSpiralRef: Fh,
      psychedelicSpiralSendsRef: Cs,
      transientDriveFxRef: hm,
      enterHoldPsyFxRef: fl,
      transientDriveSendsRef: fo,
      enterHoldPsyFxSendsRef: Ac,
      schwarmdeuterRef: di,
      schwarmdeuterSendsRef: go
    } = jke(),
    xn = P.useRef(rEe({ gameWidth: vr, gameHeight: ir })),
    [Gr, xc] = P.useState(!1),
    __rflPreviewEnsureRef = P.useRef(null),
    { rootFollowPlayfieldInside: fm, setRootFollowPlayfieldInsideGate: gm } = hSe(),
    [ji, Du] = P.useState(0),
    [Mc, bm] = P.useState(!0),
    [ym, gl] = P.useState(0.22),
    {
      keyRef: Ia,
      gameInputActive: wc,
      resonanceInputActive: bl,
      resonanceInputIndicator: Th,
      resonanceActionBadges: Lh,
      waveSoundSwellRef: Rc,
      waveStartOctaveHoldRef: Nu,
      longToneHoldRef: Sm,
      enterHoldRef: _o,
      setSustainHoldActive: vm,
      setSwellHoldActive: Cc,
      setDampHoldActive: __xenSetDamp,
      setOctaveHoldActive: Am,
      setEnterHoldActive: Bh,
      resetResonanceActionHolds: ks
    } = tPe({ room: e, nexusActive: Gr }),
    yl = 18,
    Sl = (ct, _t = "auto") => {
      KCe(ct, yn, Yt, ir, _t);
    },
    Dh = (ct) => {
      $Ce({
        y: ct,
        gameHeight: ir,
        cursorHudHzRef: Bt,
        cursorHudLastUpdateRef: An,
        setCursorHudHz: Jt,
        freqFromY: Qa,
        nowMs: performance.now()
      });
    },
    Ps = (ct, _t, Lt = "mouse") => XCe(ct, _t, Sn, na, vr, ir, Lt),
    xm = (ct, _t = Tt.current) => YCe(ct, _t, ir, lZ),
    __xenP7389FastRootReconnect = (cursorY) => {
      // Read the current ball pitch without a redundant pointer/cursor commit.
      // This synchronous ref update is the same input consumed by RFL/Bass/Drone.
      const y = xm(cursorY),
        hz = clampNum(Qa(y), 27.5, 3520);
      if (!Number.isFinite(hz) || hz <= 0) return false;
      Sc.current = hz;
      Re.__xenP7389FastReconnect?.(hz);
      return true;
    },
    mi = (ct, _t = {}) => {
      if (_t.keyboardHoldRepeat) return ct;
      if (!_t.pointerMotion) __cancelResonancePointerMotion(xn);
      __xenKeyboardFoundationReleaseAfterNextGesture(
        !_t.keyboardFoundationGesture || !__xenKeyboardFoundationDetach.isHeld()
      );
      const Lt = xm(ct);
      aEe(xn, Lt);
      const wr = clampNum(Qa(Lt), 27.5, 3520);
      if (_t.syncRootFollowInput !== !1 && Number.isFinite(wr)) {
        if (!__xenKeyboardFoundationDetach.freezeActive()) {
          Sc.current = wr;
          // Instrument semantics: an accepted keyboard pitch step takes the direct,
          // click-safe path. Mouse gliss retains its original scheduled 26ms glide.
          // Arbitration and keyboard-repeat filtering above remain unchanged.
          if (_t.keyboardFoundationGesture) Re.__xenP7389FastReconnect?.(wr, "keyboard");
        }
      }
      if (_t.syncHud !== !1 && !FCe) Dh(Lt);
      if (_t.refreshKeyboardWindow) gt((Fr) => Fr + 1);
      if (
        _t.primeSource &&
        xe &&
        Tt.current.bassRootMode === "auto" &&
        !__xenKeyboardFoundationDetach.freezeActive()
      )
        Sl(Lt, _t.primeSource);
      if (_t.previewWave) {
        const hz = _t.waveStarterOptions?.keyboardExactPitchHz;
        zo(Number.isFinite(hz) && hz > 0 ? hz : Qa(Lt), !1, _t.waveStarterOptions);
      }
      return Lt;
    },
    Nh = (ct, silent) =>
      r1e({
        params: Tt.current,
        direction: ct,
        keyboardWindowOffsetRef: ha,
        setKeyboardWindowStamp: gt,
        commitResonanceCursorY: mi,
        silent: silent === !0
      }),
    _g = () => {
      ((Fu.current = Ii(i)), (Tu.current = 1));
    },
    Mm = () => {
      const ct = xn.current;
      (oEe(xn),
        (Hu.current = []),
        (Vu.current = ct.agents.map(() => 0)),
        Pte(X.current),
        ct.agents.forEach((Lt) => {
          ((Lt.lastHit = 0),
            (Lt.lastHitAudioTimeSec = 0),
            (Lt.lastHitGain = 1),
            (Lt.lastHitX = Lt.x),
            (Lt.lastHitY = Lt.y),
            (Lt.history = []));
        }),
        Zh());
      const _t = Lr.current ?? i;
      if (_t) {
        const Lt = _t.currentTime;
        (ct.delayFeedback?.gain.setTargetAtTime(1e-4, Lt, 0.025),
          (ct.__xenEchoForceResync = true),
          ct.gain?.gain.setTargetAtTime(1e-4, Lt, 0.025),
          ct.gainB?.gain.setTargetAtTime(1e-4, Lt, 0.025));
      }
    },
    wm = () => jj(yn.current, dO(xn).cursorY, ma.current, Qa, kx, Up, Ne.hybridBlend),
    [Ou, _u] = P.useState(() => __xenStarterSourceSettings().waveStarter.preset),
    [Rm, bo] = P.useState("bright_ladder"),
    { waveStarterSampleEntries: Is, waveSoundRuntimeRef: fa } = ORe(Mc, ym, Ou);
  Npe({
    installationFieldConfig: ft,
    installationFieldConfigRef: un,
    savedResidentConstellations: He,
    room3BodyEnabled: Je,
    room3BodyEnabledRef: ot,
    room3BodyControls: Xe,
    room3BodyControlsRef: kt,
    myzelTopologyMode: Ze,
    myzelTopologyModeRef: Ke,
    myzelInstallationMix: ht,
    myzelInstallationMixRef: Mt,
    myzelInterpreterMix: Ne,
    myzelInterpreterMixRef: pt,
    myzelCentralColorMixer: Ue,
    myzelCentralColorMixerRef: an,
    nodalDeviceMatrix: Ye,
    nodalDeviceMatrixRef: Pt
  });
  const {
      handleNodalDeviceEnabledChange: vl,
      handleNodalDeviceAmountChange: Cm,
      handleNodalDeviceTargetChange: zu
    } = Ope(Ve),
    __nodalLibraryEpochState = P.useState(0),
    ju = P.useMemo(
      () => entrophonSoundOptions(__XenNodalSurfaces.options(Nj(Is))),
      [Is, __nodalLibraryEpochState[0]]
    ),
    km = P.useMemo(
      () => entrophonSoundOptions(__XenNodalSurfaces.options(_j(Is))),
      [Is, __nodalLibraryEpochState[0]]
    );
  P.useEffect(() => {
    const listener = () => __nodalLibraryEpochState[1]((v) => v + 1);
    window.addEventListener("xensonar:nodal-library-changed", listener);
    window.addEventListener("xensonar:entrophon-library-changed", listener);
    return () => {
      window.removeEventListener("xensonar:nodal-library-changed", listener);
      window.removeEventListener("xensonar:entrophon-library-changed", listener);
    };
  }, []);
  P.useEffect(
    () => () => {
      (nAe(Q), ne.current?.dispose(), (ne.current = null));
    },
    []
  );
  const Es = () => ({
      runtimeRef: Q,
      getPressureBias: () => O0(Gd(750)).pressureBias,
      getActiveScheduledToneCount: () => eo.current.length,
      getPolicy: () => yo.current,
      getAudioContext: () => Lr.current ?? i,
      recordAdaptiveAction: fr,
      emitAttack: (ct, _t, Lt) => ee.current(ct, _t, Lt)
    }),
    Oh = () => {
      let ct = ne.current;
      return (
        ct ||
        ((ct = DW({
          diagnosticName: "direct-input",
          getAudioFrame: () => {
            const _t = Lr.current;
            return _t?.state === "running" ? Math.round(_t.currentTime * _t.sampleRate) : NaN;
          },
          getPressureBias: () => O0(Gd(750)).pressureBias,
          getActiveScheduledToneCount: () => eo.current.length,
          emitDirectAttack: (_t, Lt, wr) => {
            const ctx = Lr.current ?? i;
            if (ctx?.state === "running")
              ee.current(_t, Lt, { ...Lxe(wr), directAudioTimeSec: ctx.currentTime });
          }
        })),
        (ne.current = ct),
        ct)
      );
    },
    kc = (ct, _t, traceId) =>
      ct.state === "running" &&
      Mh.tryStart(_t, ct.currentTime, eo.current.length, hl.current.canAdmitVoice(_t), traceId),
    zo = (ct, _t = !1, Lt) => {
      const wr = Lr.current ?? i;
      // P7.7: The Keyboard is an independent input lane; only the Wave Starter's
      // own gestures may be suppressed by its enabled switch.
      const __keyboardIngress =
        Lt?.keyboardGestureSource === "keyboard-direct" ||
        Lt?.keyboardGestureSource === "keyboard-glissando" ||
        Lt?.waveStarterGestureLoopLane === "klaviatur";
      if (
        !wr ||
        (!__keyboardIngress && !fa.current.enabled && !Lt?.waveStarterPreview) ||
        !Number.isFinite(ct) ||
        ct <= 0
      )
        return;
      /* MOD-SYNTH-01: Unified direct synth dispatch (Psy Lab, Desktop VST3/LV2/AU MPE, custom providers) with Thunder Mode / Hold-Pattern-Plan gate-chopping */ {
        const __directSound =
            Lt?.waveStarterPresetOverride ??
            (__keyboardIngress ? Tt.current.keyboardHoldSoundPreset : fa.current.preset),
          __directLane = __keyboardIngress ? "keyboard" : "wave";
        if (
          typeof __XenSynthRegistry !== "undefined"
            ? __XenSynthRegistry.isDirectProvider(__directSound, __directLane)
            : __XenPsyLab.isId(__directSound)
        ) {
          const __directHz = zhe({
            baseFreq: ct,
            isSector: _t,
            octaveHeld: !1,
            sourceLane: __directLane,
            openKeyboardPitch: __keyboardIngress
          }).playbackFreq;
          const __isPreview = Lt?.waveStarterPreview === true;
          const __holdLane = __keyboardIngress ? "klaviatur" : "wellenstart";
          const __thunderActive =
            !__isPreview &&
            !__xenDirectSynthKeyCtx.pointer &&
            __xenThunderLane(Tt.current, __holdLane);
          const __bpm = Math.max(40, __XenLiveTempo.followKey(Tt.current.quantizeBpm) || J || 108);
          const __hpp =
            __keyboardIngress &&
            __thunderActive &&
            !Number.isFinite(Lt?.holdIntervalMs) &&
            typeof __XenHoldPlanRuntime !== "undefined"
              ? __XenHoldPlanRuntime.forHz(Tt.current, ct)
              : null;
          const __segs = __hpp
            ? __hpp.slots
            : __keyboardIngress
              ? M4(Tt.current.keyboardHoldSegments, Tt.current.keyboardHoldCustomSegments, 24)
              : M4(
                  Tt.current.waveStarterHoldSegments,
                  Tt.current.waveStarterHoldCustomSegments,
                  24
                );
          const __bars = __hpp
            ? __hpp.bars
            : Math.max(
                0.125,
                Math.min(
                  16,
                  Number(
                    __keyboardIngress
                      ? Tt.current.keyboardHoldReferenceBars
                      : Tt.current.waveStarterHoldReferenceBars
                  ) || 1
                )
              );
          const __autoIntervalMs = Number.isFinite(Lt?.holdIntervalMs)
            ? Lt.holdIntervalMs
            : __thunderActive
              ? ((240000 / __bpm) * __bars) / Math.max(1, __segs)
              : undefined;
          const __previewGateMs = __isPreview
            ? Number.isFinite(Lt?.waveStarterPreviewDurationSec)
              ? Math.max(80, Math.min(2500, Lt.waveStarterPreviewDurationSec * 1000))
              : 520
            : undefined;
          const __enterKeyId =
            !__keyboardIngress &&
            !__isPreview &&
            !__xenDirectSynthKeyCtx.pointer &&
            (__xenDirectSynthKeyCtx.code === "Enter" ||
              __xenDirectSynthKeyCtx.code === "NumpadEnter")
              ? "Enter"
              : undefined;
          __xenDirectSynthNote(
            __keyboardIngress,
            __directHz,
            __directSound,
            __keyboardIngress ? Tt.current.keyboardMixVolume : fa.current.volume,
            {
              x: Number.isFinite(Lt?.waveLaunchX) ? Lt.waveLaunchX : dO(xn).cursorX,
              width: vr,
              tOn: Tt.current.waveTimbreGradientEnabled,
              tMode: Tt.current.waveTimbreGradientX,
              vOn: Tt.current.waveVolumeGradientEnabled,
              vMode: Tt.current.waveVolumeGradientX
            },
            {
              ...Lt,
              isPreview: __isPreview,
              isHoldPulse: !__isPreview && (Lt?.isHoldPulse === true || __thunderActive),
              holdIntervalMs: __autoIntervalMs,
              gateMs: Number.isFinite(Lt?.gateMs) ? Lt.gateMs : __previewGateMs,
              holdKeyId: Lt?.holdKeyId || __enterKeyId
            }
          );
          return;
        }
      }
      if (typeof __XenAudioProbe !== "undefined" && __XenAudioProbe.enabled)
        Lt = { ...Lt, traceId: Lt?.traceId ?? __XenAudioProbe.begin("wave", wr.currentTime) };
      if (!kc(wr, "wave", Lt?.traceId)) return;
      if (!Fxe(Lt)) {
        Oh().request(ct, _t, Lt);
        return;
      }
      tAe(Es(), ct, _t, Lt);
    },
    _h = (ct, _t = !1, Lt) => {
      const __performanceKeyboard =
        Lt?.keyboardGestureSource === "keyboard-direct" ||
        Lt?.keyboardGestureSource === "keyboard-glissando" ||
        Lt?.waveStarterGestureLoopLane === "klaviatur"; // P7.7: Keyboard and Wave Starter have independent activation ownership.
      // The keyboard's source/volume stay independent even when Wave Starter is OFF.
      // This is an ephemeral runtime view only: never mutate the Wave Starter state.
      const wr = __performanceKeyboard
        ? { ...fa.current, enabled: true, volume: Tt.current.keyboardMixVolume ?? 0.3 }
        : fa.current;
      if (!wr.enabled && !Lt?.waveStarterPreview) return;
      const Fr = Lr.current ?? i;
      if (!Fr) return;
      const Wi = dO(xn);
      Sl(Wi.cursorY, "wave");
      const ja = {
        selection: $w(Lt?.waveStarterPresetOverride ?? wr.preset),
        emitState: pL({
          baseFreq: ct,
          isSector: _t,
          cursorX: Wi.cursorX,
          octaveHeld: Nu.current,
          swell: __performanceKeyboard ? Rc.current : 0,
          runtimeVolume: Lt?.waveStarterPreview ? Math.max(wr.volume, 0.22) : wr.volume,
          waveTimbreGradientEnabled: Tt.current.waveTimbreGradientEnabled,
          waveTimbreGradientX: Tt.current.waveTimbreGradientX,
          waveVolumeGradientEnabled: Tt.current.waveVolumeGradientEnabled,
          waveVolumeGradientX: Tt.current.waveVolumeGradientX,
          options: Lt
        })
      };
      const Dc = xe && ot.current && Ke.current !== "installation",
        Ho =
          (Br && aa.waves.enabled && (aa.waves.send > 0.002 || aa.waves.wet > 0.002)) ||
          (_a && qu.waves.enabled && qu.waves.send > 0.002) ||
          (!!et.droneDriveOn && Go.waves.enabled && Go.waves.send > 0.002) ||
          (Ao && _o.current && pi.waveSend > 0.002) ||
          (Bm && Ts.waves.enabled && Ts.waves.send > 0.002) ||
          (qe && at > 0.002),
        zs =
          ja.selection.kind === "preset"
            ? {
                presetId: ja.selection.presetId,
                playbackFreqHz: ja.emitState.playbackFreq,
                productVolume: ja.emitState.volume,
                runtimeVolume: Lt?.waveStarterPreview ? Math.max(wr.volume, 0.22) : wr.volume,
                isSector: _t,
                waveGradient: ja.emitState.waveGradient,
                swellBlend: 0,
                overtonesEnabled: Tt.current.waveOvertonesEnabled,
                overtoneAmounts: Tt.current.waveOvertones,
                overtoneWaveform: Tt.current.waveOvertoneWaveform,
                overtoneMode: Tt.current.waveOvertoneMode,
                overtoneGlobalLevel: Tt.current.waveOvertoneGlobalLevel
              }
            : null,
        Vo = zs ? o9(zs) : null,
        qi = PCe({
          heldLong: Sm.current,
          forceSustainExtend: !!Lt?.forceSustainExtend,
          bodyExciterExpected: Dc,
          activeWaveAux: Ho,
          waveGradientAmount: ja.emitState.waveGradient.amount,
          overtonesEnabled: Tt.current.waveOvertonesEnabled,
          overtoneMode: Tt.current.waveOvertoneMode,
          swellBlend: 0,
          c11CorePlanReady: !!Vo?.ok,
          c11CorePlanReason: Vo?.ok === !1 ? Vo.reason : null
        }),
        Qm = MEe,
        Bl =
          ue.enabled && qi.c11Allowed && Ho
            ? () => (
                AL({
                  ctx: Fr,
                  activeMask:
                    (Br && aa.waves.enabled && (aa.waves.send > 0.002 || aa.waves.wet > 0.002)
                      ? 1
                      : 0) |
                    (_a && qu.waves.enabled && qu.waves.send > 0.002 ? 2 : 0) |
                    (et.droneDriveOn && Go.waves.enabled && Go.waves.send > 0.002 ? 4 : 0) |
                    (Ao && _o.current && pi.waveSend > 0.002 ? 8 : 0) |
                    (Bm && Ts.waves.enabled && Ts.waves.send > 0.002 ? 16 : 0) |
                    (qe && at > 0.002 ? 32 : 0),
                  essentialWaveOnly: !1,
                  enterHoldPsyFxEnabled: Ao,
                  enterHoldActive: _o.current,
                  ensureCollectiveMemoryFx: Cl,
                  ensurePsychedelicSpiralDevice: fi,
                  ensureTransientDriveDevice: Vi,
                  ensureEnterHoldPsyFxDevice: Qu,
                  ensureSchwarmdeuterDevice: Uu,
                  ensureMyzelPostFxRouter: Fc
                }),
                exe({
                  ctx: Fr,
                  essentialWaveOnly: !1,
                  transientDriveWaves: fo.current.waves,
                  psychedelicSpiralWaves: Cs.current.waves,
                  collectiveMemoryWaves: Br ? _memoryPortsRef.current.waves : null,
                  enterHoldPsyFxWaves: Ac.current.waves,
                  enterHoldPsyFxEnabled: Ao,
                  enterHoldActive: _o.current,
                  schwarmdeuterWaves: go.current.waves,
                  myzelPostFxWaves: er.current.waves
                })
              )
            : null;
      RCe({
        ctx: Fr,
        isSector: _t,
        options: Lt,
        selection: ja.selection,
        resolved: ja.emitState,
        entrophonActive: !!ja.selection.entrophonPreset || !!Lt?.entrophonWaveActive,
        rootFollowActive: !!et.rootFollowLoopActive,
        browserImplant: ue,
        transientRuntime: hl.current,
        c11CorePlan: null,
        c11CorePlanInput: zs,
        c11CoreToneCount: Vo?.ok ? Vo.toneCount : null,
        c11AuxTargets: Qm,
        c11PrepareAuxTargets: Bl,
        c11Allowed: qi.c11Allowed,
        c11BypassReason: qi.c11BypassReason,
        executor: re,
        coreOwnerAllowed: qi.coreOwnerAllowed,
        coreOwnerBypassReason: qi.coreOwnerBypassReason
      }) !== "owned" &&
        Exe({
          ctx: Fr,
          resolvedDirect: ja,
          baseFreq: ct,
          isSector: _t,
          options: Lt,
          runtime: wr,
          cursor: Wi,
          octaveHeld: Nu.current,
          swellBlend: 0,
          heldLong: Sm.current,
          nexusSound: {
            waveTimbreGradientEnabled: Tt.current.waveTimbreGradientEnabled,
            waveTimbreGradientX: Tt.current.waveTimbreGradientX,
            waveVolumeGradientEnabled: Tt.current.waveVolumeGradientEnabled,
            waveVolumeGradientX: Tt.current.waveVolumeGradientX,
            waveOvertonesEnabled: Tt.current.waveOvertonesEnabled,
            waveOvertones: Tt.current.waveOvertones,
            waveOvertoneWaveform: Tt.current.waveOvertoneWaveform,
            waveOvertoneMode: Tt.current.waveOvertoneMode,
            waveOvertoneGlobalLevel: Tt.current.waveOvertoneGlobalLevel
          },
          fxRoutes: {
            ensureCollectiveMemoryFx: Cl,
            ensurePsychedelicSpiralDevice: fi,
            ensureTransientDriveDevice: Vi,
            ensureEnterHoldPsyFxDevice: Qu,
            ensureSchwarmdeuterDevice: Uu,
            ensureMyzelPostFxRouter: Fc
          },
          fxTargets: {
            activeMask:
              (Br && aa.waves.enabled && (aa.waves.send > 0.002 || aa.waves.wet > 0.002) ? 1 : 0) |
              (_a && qu.waves.enabled && qu.waves.send > 0.002 ? 2 : 0) |
              (et.droneDriveOn && Go.waves.enabled && Go.waves.send > 0.002 ? 4 : 0) |
              (Ao && _o.current && pi.waveSend > 0.002 ? 8 : 0) |
              (Bm && Ts.waves.enabled && Ts.waves.send > 0.002 ? 16 : 0) |
              (qe && at > 0.002 ? 32 : 0),
            get transientDriveWaves() {
              return fo.current.waves;
            },
            get psychedelicSpiralWaves() {
              return Cs.current.waves;
            },
            get collectiveMemoryWaves() {
              return Br ? _memoryPortsRef.current.waves : null;
            },
            get enterHoldPsyFxWaves() {
              return Ac.current.waves;
            },
            enterHoldPsyFxEnabled: Ao,
            enterHoldActive: _o.current,
            get schwarmdeuterWaves() {
              return go.current.waves;
            },
            get myzelPostFxWaves() {
              return er.current.waves;
            }
          },
          activeScheduledTonesRef: eo,
          transientRuntime: hl.current,
          beginTransientEvent: (Dl, Qi, Nc) => Ec(Dl, Qi, Nc),
          getWaveOutput: (Dl) =>
            __XenLoopRec.route(
              Dl,
              __performanceKeyboard ? "keyboard" : "wave",
              ja.selection.kind === "sample"
                ? __XenPan.route(Dl, __performanceKeyboard ? "keyboard" : "wave", hi(Dl, "space"))
                : hi(Dl, "space")
            ),
          primeMyzelFromY: () => {},
          playScheduledTone: Hm,
          triggerBodyExciter: bv,
          enqueueOvertoneArp: Dr,
          playOvertoneArpNow: __arpNow
        });
    };
  ee.current = _h;
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    typeof __XenSynthRegistry.setClassicDirectPilot === "function" &&
    !__XenSynthRegistry.getClassicDirectPilotStats?.().enabled
  ) {
    __XenSynthRegistry.setClassicDirectPilot({
      dispatch: (req) => {
        ee.current?.(req.hz, !1, {
          ...(req.opts || {}),
          keyboardGestureSource: req.lane === "keyboard" ? "keyboard-direct" : undefined,
          waveStarterPresetOverride: req.id,
          waveStarterPreview: req.isPreview === true
        });
        return true;
      }
    });
  }
  /* P7.37: render the ENTIRE saved tuning to one native audio buffer before
   starting playback. The previous 340ms lookahead could lose notes whenever
   the main thread stalled beyond the lookahead. Once rendered, individual
   attacks belong solely to the audio sample clock, not any JS scheduler.
   Original Bowed Glass partial definitions, short preview-only articulation;
   no mutation of the live Keyboard, voice owner, instrument or transport. */
  P.useEffect(() => {
    if (typeof __XenMetaAudition === "undefined") return;
    return __XenMetaAudition.register("grid", {
      available: (entry) =>
        __xenMetaGridPreviewPitches(
          Number(Tt.current?.gridBase ?? 110),
          entry.id,
          entry.gridProfile
        ).length > 0,
      start: (entry, finished) => {
        const notes = __xenMetaGridPreviewPitches(
          Number(Tt.current?.gridBase ?? 110),
          entry.id,
          entry.gridProfile
        );
        if (!notes.length) return null;
        let canceled = false,
          source = null;
        const stepSec = 0.155,
          tailSec = 0.132;
        // P7.35-F2 timbre and every saved scale step are intentionally preserved.
        const partials = gL("bowed_glass").slice(0, 3);
        const cancel = () => {
          if (canceled) return;
          canceled = true;
          if (source) {
            source.onended = null;
            try {
              source.stop();
            } catch {}
            try {
              source.disconnect();
            } catch {}
            source = null;
          }
        };
        // No prewarming on room load; first click activates the existing audio bus.
        Promise.resolve()
          .then(() => Bs())
          .then(async (ctx) => {
            if (canceled) return;
            if (!ctx || ctx.state !== "running") {
              finished();
              return;
            }
            const sampleRate = ctx.sampleRate;
            const duration = (notes.length - 1) * stepSec + tailSec + 0.04;
            const frameCount = Math.ceil(duration * sampleRate);
            // Built-in OfflineAudioContext does DSP asynchronously and returns a PCM
            // AudioBuffer. This is NOT an additional live synth or timing worklet.
            const offline = new OfflineAudioContext(1, frameCount, sampleRate);
            for (let i = 0; i < notes.length; i++) {
              const when = i * stepSec,
                hz = notes[i];
              const noteGain = offline.createGain(),
                noteFilter = offline.createBiquadFilter();
              noteFilter.type = "lowpass";
              noteFilter.frequency.setValueAtTime(3200, when);
              noteFilter.Q.setValueAtTime(0.7, when);
              noteGain.gain.setValueAtTime(0.00001, when);
              noteGain.gain.linearRampToValueAtTime(0.12, when + 0.012);
              noteGain.gain.exponentialRampToValueAtTime(0.00001, when + tailSec);
              noteGain.connect(noteFilter);
              noteFilter.connect(offline.destination);
              for (const spec of partials) {
                const launch = when + Math.max(0, Number(spec.delay) || 0);
                const stopAt = when + tailSec + 0.008;
                if (launch >= stopAt) continue;
                const osc = offline.createOscillator(),
                  gain = offline.createGain();
                osc.type = spec.waveform;
                osc.frequency.setValueAtTime(hz * spec.freqMul, launch);
                gain.gain.setValueAtTime(Math.max(0, spec.gainMul), launch);
                osc.connect(gain);
                gain.connect(noteGain);
                osc.start(launch);
                osc.stop(stopAt);
              }
            }
            const rendered = await offline.startRendering();
            if (canceled) return;
            if (ctx.state !== "running") {
              finished();
              return;
            }
            // Exactly ONE live source; no per-step JS wakeups or catch-up bursts.
            const output = __XenPan.route(ctx, "keyboard", hi(ctx, "space"));
            source = ctx.createBufferSource();
            source.buffer = rendered;
            source.connect(output);
            source.onended = () => {
              if (canceled) return;
              source.disconnect();
              source = null;
              finished();
            };
            source.start(ctx.currentTime + 0.035);
          })
          .catch((error) => {
            if (canceled) return;
            console.warn("[xensonar][grid-audition][buffer-render]", error);
            cancel();
            finished();
          });
        return cancel;
      }
    });
  }, []);
  const {
    initialOvertonesByPreset: Oa,
    nexusParamsRef: Tt,
    nParamsUI: et,
    updateNParams: Mr,
    rootFollowUiStorageKey: Gu
  } = $2e();
  /* HPM02 audition: register the actual, room-scoped Live Room audio owner; never create a second engine. */
  P.useEffect(() => {
    const api = {
      getContext: () => Lr.current ?? i,
      ensureReady: () => Bs(),
      getDestination: (ctx, lane) => __XenPan.route(ctx, lane, hi(ctx, "space")),
      sourceForLane: (lane) =>
        lane === "Keyboard"
          ? Tt.current.keyboardHoldSoundPreset || ""
          : Tt.current.waveStarterHoldSoundPreset || Ou || ""
    };
    __XenHPM03LivePreviewBridge.current = api;
    return () => {
      if (__XenHPM03LivePreviewBridge.current === api) __XenHPM03LivePreviewBridge.current = null;
    };
  }, [i, Ou]);
  /* P9-C2: one main-room BPM. The legacy gridTempoBpm interface is an alias,
   not a second clock/state. Presets, restores and UI all read this owner. */
  const J = et.quantizeBpm,
    te = Math.round(yS(J, H, K) * 1e3);
  const Z = P.useCallback(
    (raw) => {
      const value = Number(raw);
      if (!Number.isFinite(value)) return;
      const bpm = Math.max(40, Math.min(240, Math.round(value)));
      if (Tt.current.quantizeBpm !== bpm) Mr({ quantizeBpm: bpm });
    },
    [Mr]
  );
  // N6: shortcuts and full menus share selections and the same bounded history.
  const __performanceLastSources = P.useRef(null);
  P.useEffect(() => {
    const remember = () => {
      const next = {
          wave: __xenWaveStarterMenuValue(Ou),
          particle: et.particlePreset,
          keyboard: et.keyboardHoldSoundPreset ?? Ou
        },
        previous = __performanceLastSources.current;
      __performanceLastSources.current = next;
      for (const lane of ["wave", "particle", "keyboard"])
        if (
          previous
            ? previous[lane] !== next[lane]
            : !__XenPerformanceCatalog.snapshot()[lane].length
        )
          __XenPerformanceCatalog.remember(lane, next[lane]);
    };
    remember();
    return Kie(remember);
  }, [Ou, et.particlePreset, et.keyboardHoldSoundPreset]);
  P.useEffect(() => {
    const update = () => __XenNodalSurfaces.placement?.(__XenPan.snapshot());
    update();
    return __XenPan.subscribe(update);
  }, []);
  // P3C-DIAG: control-side snapshots, no DSP-thread probes or graph operations.
  P.useEffect(() => {
    const instrumentCache = new Map();
    const inspect = () => {
      const params = Tt.current || et;
      const slots = typeof XenSonarSourceSlots === "function" ? XenSonarSourceSlots() : {};
      const waveId = __xenWaveStarterMenuValue(fa.current?.preset ?? Ou);
      const sources = {
        wave: { id: waveId, enabled: Mc, volume: ym, preset: fa.current?.preset ?? Ou },
        keyboard: {
          id: params.keyboardHoldSoundPreset ?? waveId,
          hold: params.keyboardHoldEnabled ?? null
        },
        particle: {
          id: params.particlePreset ?? null,
          sampleMode: params.particleSampleProfileMode ?? null
        }
      };
      const relevantKeys =
        /^(keyboard|particle|wave|drone|rootFollow|gridTuning|quantize|nexus.*(Volume|Gradient|Overtone)|resonance)/i;
      const settings = {};
      for (const [key, value] of Object.entries(params))
        if (
          relevantKeys.test(key) &&
          (value === null ||
            typeof value === "number" ||
            typeof value === "boolean" ||
            typeof value === "string" ||
            (Array.isArray(value) && value.length <= 32))
        )
          settings[key] = value;
      const needsLibrary = Object.values(sources).some(
        (x) => x.id?.startsWith?.("nodal:") && !instrumentCache.has(x.id)
      );
      const library = needsLibrary ? __XenNodalLibrary.list() : [];
      for (const [slot, entry] of Object.entries(sources)) {
        const id = entry.id;
        if (typeof id === "string" && id.startsWith("nodal:")) {
          if (!instrumentCache.has(id)) {
            const instrumentEntry = library.find(
              (item) => "nodal:" + item.id + "@" + item.revision === id
            );
            const inst = instrumentEntry?.instrument;
            if (inst)
              instrumentCache.set(id, {
                id: instrumentEntry.id,
                revision: instrumentEntry.revision,
                name: inst.name,
                nodeCount: inst.nodes?.length ?? 0,
                activeNodes: inst.nodes?.filter((n) => !n.muted).length ?? 0,
                nodes: inst.nodes ?? [],
                edges: inst.edges ?? [],
                kernelVersion: inst.kernelVersion ?? null
              });
          }
          entry.instrument = instrumentCache.get(id) ?? null;
        }
        if (id === "entrophon")
          try {
            entry.entrophonConfig = Ew("wave");
          } catch {}
      }
      const context = Lr.current ?? i;
      __XenSoundTrace.observe({
        sources,
        nodal: slots,
        load: __XenNodalSurfaces.snapshot(),
        settings,
        room: e,
        audio: {
          state: context?.state ?? null,
          sampleRate: context?.sampleRate ?? null,
          currentTime: context?.currentTime ?? null,
          c11Owner: ue.snapshot?.ownsLane ?? false
        },
        audioContext: context
      });
    };
    // Diagnostic snapshots must not wake while the Live Room is used as an instrument.
    let timer = null;
    const syncCapture = () => {
      if (__XenSoundTrace.enabled) {
        if (timer === null) {
          inspect();
          timer = window.setInterval(inspect, 250);
        }
      } else if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const detach = __XenSoundTrace.subscribeCapture(syncCapture);
    syncCapture();
    return () => {
      detach();
      if (timer !== null) window.clearInterval(timer);
    };
  }, [Ou, Mc, ym, e]);
  const Gi = Yke({
      gameInputActive: wc,
      resonanceInputActive: bl,
      keyRef: Ia,
      nexusParamsRef: Tt,
      metronomePulse: Ae,
      scheduleStableRhythmMetronomePulse: ce,
      clearStableRhythmMetronomeTimeouts: ge
    }),
    {
      quantizeAnchorRef: Pc,
      waveCollisionQueueRef: Hu,
      particleQuantizeSeenRef: Vu,
      particleQuantizeTimerRef: zh,
      waveOvertoneArpQueueRef: ra,
      waveOvertoneArpTimerRef: Al,
      quantizedTrafficQueueRefs: xl,
      waveOvertoneArpTrafficRefs: Wu,
      setGridTempoBpmWithTrafficReset: Ml,
      setQuantizeGridMode: to,
      cycleQuantizeGrid: no
    } = hhe({
      nexusRefs: xn,
      nexusParamsRef: Tt,
      trafficRef: U,
      setGridTempoBpm: Z,
      setQuantizeGrid: q
    }),
    jo = rhe({ particleQuantizeGrid: H }),
    { performanceCrisisRuntimePolicy: ga } = jo,
    yo = P.useRef(ga.waveStarter);
  yo.current = ga.waveStarter;
  const { exportedDrumConfigs: So, selectedExportedDrumConfig: wl } = Tfe({
      drumConfigId: et.drumConfigId,
      drumConfigMode: et.drumConfigMode,
      nexusParamsRef: Tt,
      updateNParams: Mr
    }),
    Pm = async () => {
      await vfe({ selectedExportedDrumConfig: wl });
    },
    Im = async () => {
      await Afe({
        selectedExportedDrumConfig: wl,
        currentDrumConfigId: () => Tt.current.drumConfigId,
        updateNParams: Mr
      });
    },
    Em = ake(),
    {
      collectiveMemoryEnabled: Br,
      setCollectiveMemoryEnabled: rr,
      collectiveMemoryWindow: dn,
      setCollectiveMemoryWindow: Hi,
      collectiveMemoryUi: aa,
      setCollectiveMemoryUi: Fm,
      setCollectiveMemoryMonitor: tn,
      psychedelicSpiralEnabled: _a,
      setPsychedelicSpiralEnabled: Tm,
      psychedelicSpiralFollow: Rl,
      setPsychedelicSpiralFollow: vo,
      psychedelicSpiralUi: qu,
      setPsychedelicSpiralUi: Lm,
      setPsychedelicSpiralMonitor: zg,
      enterHoldPsyFxEnabled: Ao,
      enterHoldPsyFxUi: pi,
      transientDriveUi: Go,
      setTransientDriveUi: Fs,
      updateTransientDriveSource: jg,
      schwarmEnabled: Bm,
      schwarmUi: Ts,
      setSchwarmMonitor: jh,
      setControlPerfMonitor: Ic,
      setTransientRuntimeMonitor: ba
    } = Em;
  Gke({ transientRuntimeRef: hl, setTransientRuntimeMonitor: ba });
  const Gh = Nve({ nexusParamsRef: Tt }),
    sv = YZ({
      liveMasterBusRuntimeRefs: x,
      finalMixAnalyserRef: d,
      audioEventIntakeMonitorRef: O,
      audioEventIntakeMonitorChannel: l.audioEventIntakeMonitorChannel,
      audioTapMonitorChannel: l.audioTapMonitorChannel,
      audioTapScratchRef: g,
      preFxTapAnalyserRef: p,
      postFxTapAnalyserRef: f,
      monitorTapAnalyserRef: b,
      setAudioEventIntakeMonitor: B,
      setAudioTapMonitor: _,
      audioBurstRuntime: j,
      postMasterOutput: G,
      rootFollowRuntimeRefs: Re,
      transientRuntimeRef: hl,
      nParamsUI: et,
      liveMasterMonitor: F,
      room: e,
      waveSoundEnabled: Mc,
      liveMasteringEnabled: A,
      collectiveMemoryEnabled: Br,
      collectiveMemoryUi: aa,
      collectiveFxRef: Rs,
      collectiveMemorySendsRef: _memoryPortsRef,
      finalMixProbeRef: pm,
      psychedelicSpiralRef: Fh,
      psychedelicSpiralSendsRef: Cs,
      psychedelicSpiralEnabled: _a,
      psychedelicSpiralUi: qu,
      transientDriveUi: Go,
      transientDriveFxRef: hm,
      transientDriveSendsRef: fo,
      enterHoldPsyFxRef: fl,
      enterHoldPsyFxSendsRef: Ac,
      enterHoldPsyFxEnabled: Ao,
      enterHoldPsyFxUi: pi,
      schwarmdeuterRef: di,
      schwarmdeuterSendsRef: go,
      schwarmEnabled: Bm,
      schwarmUi: Ts,
      nexusRefs: xn,
      nexusParamsRef: Tt,
      myzelEnabled: xe,
      myzelPostFxEnabled: qe,
      myzelPostFxParallel: at,
      myzelPostFxRouterRef: Dn,
      myzelPostFxSendsRef: er,
      myzelPostFxConnectionsRef: tr,
      gameRefs: Kr
    }),
    {
      ensureFinalMixBus: Hh,
      ensureDrumMixBus: qR,
      getLiveMasterBus: hi,
      ensureRecordingDestination: Hr,
      ensureExternalGameRecordingCaptureBus: Gg,
      recordAudioTapSnapshot: Dm,
      beginTransientEvent: Ec,
      ensureCollectiveMemoryFx: Cl,
      releaseCollectiveMemoryFx: _releaseMemory,
      ensurePsychedelicSpiralDevice: fi,
      releasePsychedelicSpiralDevice: _releaseSpiral,
      ensureTransientDriveDevice: Vi,
      ensureEnterHoldPsyFxDevice: Qu,
      releaseEnterHoldPsyFxDevice: _releaseHold,
      ensureSchwarmdeuterDevice: Uu,
      releaseSchwarmdeuterDevice: _releaseSchwarm,
      ensureMyzelPostFxRouter: Fc,
      collectSchwarmSnapshots: lv
    } = sv,
    kl = __xenB5Off,
    Vh = pSe({ getCursorY: () => xn.current.cursorY, freqFromY: Qa, minHz: 27.5, maxHz: 3520 }),
    Wh = () => {
      const heldRoot = __xenKeyboardFoundationDetach.rootHz();
      if (heldRoot !== null) return clampNum(heldRoot, 27.5, 3520);
      const ct = Sc.current;
      return typeof ct == "number" && Number.isFinite(ct) ? clampNum(ct, 27.5, 3520) : Vh();
    },
    cv = P.useCallback((ct) => {
      Number.isFinite(ct) && (Sc.current = clampNum(ct, 27.5, 3520));
    }, []);
  rke({
    spectralForgeCutUploadRafIdsRef: a.spectralForgeCutUploadRafIdsRef,
    spectralForgeCutUploadSequenceRef: a.spectralForgeCutUploadSequenceRef,
    setSpectralForgeExternalAudioFile: a.setSpectralForgeExternalAudioFile,
    setSpectralForgeExternalAudioOrigin: a.setSpectralForgeExternalAudioOrigin,
    setSpectralForgeEntryScrollIntent: a.setSpectralForgeEntryScrollIntent,
    setRoom: t
  });
  const {
      recentLoopHotkeyEntries: Ku,
      recentRootFollowHotkeyEntries: Hg,
      selectedLoopMaterial: Tc,
      selectedRootFollowLoop: $u,
      selectedRootFollowLoopConfig: uv,
      managedLoopMaterial: dv,
      selectedLoopHandoffProfile: Lc,
      rootFollowPreviewActive: Pl,
      materialLoopPanelProps: qh,
      selectMaterialLoopDirect: mv,
      toggleMaterialLoopDirect: Xu,
      browseMaterialLoopWithUmlaut: Nm,
      selectRootFollowLoopDirect: Qh,
      toggleRootFollowLoopDirect: Om,
      browseRootFollowLoopWithUmlaut: Uh
    } = yge({
      nParamsUI: {
        materialLoopActive: et.materialLoopActive,
        materialLoopId: et.materialLoopId,
        materialLoopSyncToBeat: et.materialLoopSyncToBeat,
        materialLoopTimeMode: et.materialLoopTimeMode,
        materialLoopVolume: et.materialLoopVolume,
        rootFollowLoopActive: et.rootFollowLoopActive,
        rootFollowLoopId: et.rootFollowLoopId,
        rootFollowLoopTimeMode: et.rootFollowLoopTimeMode,
        rootFollowLoopVolume: et.rootFollowLoopVolume,
        rootFollowLoopGranulationMode: et.rootFollowLoopGranulationMode,
        rootFollowGranularSettings: Jr(
          et.rootFollowGranularSettings,
          et.rootFollowLoopGranulationMode
        ),
        rootFollowImpulsRasterEvery: et.rootFollowImpulsRasterEvery,
        rootFollowImpulsRasterCycleDiv: et.rootFollowImpulsRasterCycleDiv,
        rootFollowImpulsRasterClockMode: et.rootFollowImpulsRasterClockMode,
        rootFollowImpulsRasterPattern: et.rootFollowImpulsRasterPattern,
        rootFollowImpulsRasterMuted: et.rootFollowImpulsRasterMuted,
        resonanceHotkeyMode: et.resonanceHotkeyMode,
        quantizeBpm: et.quantizeBpm,
        drumActive: et.drumActive,
        drumPattern: et.drumPattern,
        drumConfigMode: et.drumConfigMode,
        drumConfigId: et.drumConfigId,
        drumVolume: et.drumVolume
      },
      getCurrentMaterialLoopId: () => Tt.current.materialLoopId,
      getCurrentMaterialLoopActive: () => Tt.current.materialLoopActive,
      updateNParams: Mr,
      clampIndex: clampNum,
      hotkeyCount: kT.length,
      validGroups: H0,
      myzelFollowForgeHandoff: It,
      setMyzelPostFxGroup: lt,
      hotkeyLabels: Gue,
      getCurrentRootFollowAnchorHz: Vh,
      getDefaultRootFollowAnchorHz: () => Math.max(1, Tt.current.gridBase / 2),
      setRootFollowAuditionPitchHz: cv,
      ensurePreviewAudioReady: () => __rflPreviewEnsureRef.current?.()
    }),
    pv = P.useCallback(() => {
      Jy({ setRoom: t, setFamilyRequestedActive: r });
    }, []),
    Il = Ove({
      nexusRefs: xn,
      getDroneVolume: () => ji,
      getLiveMasterBus: hi,
      collectiveMemorySendsRef: _memoryPortsRef,
      ensureCollectiveMemoryFx: Cl,
      ensurePsychedelicSpiralDevice: fi,
      myzelPostFxSendsRef: er,
      myzelPostFxConnectionsRef: tr,
      psychedelicSpiralSendsRef: Cs,
      transientDriveSendsRef: fo,
      schwarmdeuterSendsRef: go
    }),
    { myzelSynthGraph: _m } = Il,
    { ensureDroneGraphRouting: El } = Uwe(Il.droneGraphRouting),
    Yu = (ct, _t) => {
      const Lt = Lr.current ?? i;
      if (!Lt) return;
      const wr = xn.current;
      El(Lt);
      const Fr = Tt.current,
        Wi = ct ?? Fr.droneJIOvertones,
        ja = clampNum(_t ?? Fr.droneTimbre ?? 0, 0, 1),
        Dc = ji <= 5e-4,
        Ho = Lt.currentTime,
        zs = wr.manualJiMaster;
      zs && zs.gain.setTargetAtTime(Dc ? 1e-4 : 0.28 + ja * 0.72, Ho, 0.035);
      for (const Vo of oc) {
        const qi = xn.current.manualJiGains[Vo.label];
        if (!qi) continue;
        const Qm = clampNum(Wi[Vo.label] ?? 0, 0, 1),
          Bl = Dc ? 0 : Qm * (0.008 + 0.07 * ja);
        qi.gain.setTargetAtTime(Bl, Ho, 0.035);
      }
    },
    __xenLegacyMyzelPowerSync = (xn.current.__xenLegacyMyzelWanted = xe && Ze !== "installation"),
    zm = (ct) => {
      const _t = _m.nexusRefs.current;
      if (!_t.__xenLegacyMyzelWanted) return null;
      if (_t.myzelMasterGain) return _t.myzelMasterGain;
      _m.myzelPostFxConnectionsRef.current.myzel = false;
      const Lt = _ve(ct);
      (zve(Lt, { driveEnabled: tt, driveAmount: Ne.driveAmount, createDriveCurve: Tx }),
        jve(Lt),
        Gve(Lt),
        Hve(Lt),
        Vve(Lt),
        Wve(Lt),
        qve(Lt));
      const wr = _t.droneGroupBus ?? _m.getLiveMasterBus(ct, "drone");
      return (
        Qve(Lt, wr),
        gpe(ct, _t, wr, _t.noiseBuffer),
        Uve(Lt, wr),
        Kve(Lt, _m, ct),
        $ve(Lt),
        n1e(_t, Lt),
        Xve(Lt, _m),
        Lt.master
      );
    },
    Fl = Fee({
      audioCtx: i,
      setAudioCtx: s,
      audioCtxRef: Lr,
      audioWarmupDoneRef: Ch,
      audioWarmupPromiseRef: kh,
      waitForAudioCommit: __f447WaitAudioCommit,
      keyboardPitchAudioReadyLatchRef: Ph,
      ensureFinalMixBus: Hh,
      getLiveMasterBus: hi,
      applyRealtimeDroneOvertones: Yu,
      ensureMyzelSynth: zm,
      liveDeviceWarmups: [
        { id: "collective-memory", ensure: Cl },
        { id: "psychedelic-spiral", ensure: fi },
        { id: "transient-drive", ensure: Vi },
        { id: "enter-hold", ensure: Qu },
        { id: "schwarmdeuter", ensure: Uu },
        { id: "myzel-post", ensure: Fc }
      ],
      isMyzelRequired: () => xn.current.__xenLegacyMyzelWanted === true,
      prepareLiveSources: () =>
        Promise.all([
          __XenNodalSurfaces.select("particle", Tt.current.particlePreset),
          __XenNodalSurfaces.select("wave", fa.current.preset),
          __XenNodalSurfaces.select(
            "keyboard",
            Tt.current.keyboardHoldSoundPreset ?? fa.current.preset
          )
        ]),
      getLiveSampleSelections: () => [
        fa.current.preset,
        Tt.current.keyboardHoldSoundPreset,
        Tt.current.particlePreset,
        un.current.residentSound,
        fn
      ]
    }),
    {
      initAudio: Ls,
      prewarmAudioRuntime: Ju,
      ensureAudioReady: Bs,
      ensureKeyboardPitchAudioReadyOnce: Vg,
      warmMyzelAudioRuntime: jm
    } = Fl;
  __rflPreviewEnsureRef.current = Bs;
  P.useEffect(
    () =>
      __XenLoopRec.bind({
        ready: Bs,
        params: () => Tt.current,
        patch: Mr,
        anchor: () => Pc.current
      }),
    [Bs, Mr]
  );
  P.useEffect(() => __XenLoopRec.rootActive(!!et.rootFollowLoopActive), [et.rootFollowLoopActive]);
  Tee({
    audioCtxRef: Lr,
    ensureAudioReady: Bs,
    ensureExternalGameRecordingCaptureBus: Gg,
    getLiveMasterBus: hi
  });
  const {
      resetAudioPairTherapistRuntime: Gm,
      rootFollowHealth: hv,
      workspacePackageActivationReport: fv,
      clearRootFollowBrowserState: Zu,
      reactivateRootFollowFromLoadedPackage: Kh
    } = kbe({
      audioContextState: Lr.current?.state ?? i?.state ?? "no AudioContext",
      selectedRootFollowLoop: $u,
      fallbackSelectedLoopId: et.rootFollowLoopId ?? null,
      rootFollowLoopActive: !!et.rootFollowLoopActive,
      rootFollowPreviewActive: Pl,
      rootFollowPlayfieldInside: fm,
      rootFollowEntries: qh.rootFollowLoopEntries?.length ?? 0,
      materialEntries: qh.exportedLoopMaterials ?? [],
      selectedLoopMaterial: Tc,
      rootFollowUiStorageKey: Gu,
      rootFollowRuntimeRefs: Re,
      materialLoopRuntimeRefs: Ce,
      updateNParams: Mr,
      setAudioPairTherapistStatus: V,
      resetResonanceTransientState: Mm,
      audioTrafficForensicsRef: U,
      ensureAudioReady: Bs,
      prewarmAudioRuntime: Ju
    }),
    Ea = Dve({
      ensureAudioReady: Bs,
      ensureRecordingDestination: Hr,
      isEditableTarget: Qp,
      isForgeHotkeyTarget: ng
    }),
    Wg = P.useCallback(() => {
      if (Ea.recordingActive) {
        (Ea.recordingTake.stopRecording(),
          Jy({ setRoom: t, setFamilyRequestedActive: r }),
          Pie("smooth"));
        return;
      }
      Ea.recordingTake.startRecording().catch((ct) => {
        hr("runtime", "header-master-recording-start", ct);
      });
    }, [Ea.recordingActive, Ea.recordingTake, r, t]),
    discardRecordingFromHeader = () => Ea.recordingTake.discardRecording(),
    qg = Kpe({
      topologyRefs: Ir,
      topologyWidth: mu,
      topologyHeight: tc,
      installationFieldConfig: ft,
      setInstallationFieldConfig: Ot,
      setMyzelTopologyMode: st,
      setMyzelEnabled: Be,
      setMyzelNodeMode: Se,
      setMyzelPattern: Te,
      setMyzelPostFxEnabled: mt,
      setSystemState: Ja,
      topologyLoopErrorRef: ui,
      warmMyzelAudioRuntime: jm,
      myzelEnabled: xe,
      setInstallationSoundEnabled,
      ensureMyzelAudioReady: () => {
        void Bs().catch((error) => hr("audio", "mycelium-power-on", error));
      },
      isInNodalRoom: () => e === "TOPOLOGY",
      openMyzelRoom: () => {
        (st("installation"), t("TOPOLOGY"));
      }
    }),
    nodalNavigation = useNodalNavigation(P, {
      openMelodic: () => {
        (CT("canonical"), lH("host"), t("L3LAB"));
      },
      openDesigner: (payload) => {
        ((__NodalPendingDesign = payload?.instrument ?? payload ?? null),
          (__NodalPendingEditTarget = payload?.target ?? null),
          (__NodalPendingLibraryEntry = payload?.libraryEntry ?? null),
          qg.setMyzelModeAndPower(payload ? "sounddesign" : "installation"),
          t("TOPOLOGY"));
      }
    }),
    { resetMyzelTopologyNodes: ro, setMyzelModeAndPower: xo, toggleMyzelEnabled: Ds } = qg,
    {
      setDronePreset: $h,
      setDroneOvertone: gv,
      setWaveOvertone: Tl,
      applyWaveOvertonePreset: Mo
    } = iEe({ nexusParamsRef: Tt, updateNParams: Mr }),
    __arpEntries = (ct, _t, Lt, wr) => {
      const Fr = Tt.current;
      if (
        !Fr.waveOvertonesEnabled ||
        !(Fr.waveOvertoneMode === "arp" || Fr.waveOvertoneMode === "hybrid")
      )
        return null;
      const Wi = Lr.current ?? i;
      if (!Wi || Lt.length === 0) return null;
      const ja = clampNum(Fr.waveOvertoneGlobalLevel ?? 1, 0, 2.5),
        Dc = Math.max(40, Fr.quantizeBpm || J || 108),
        Ho = ZJ(Dc, Fr.waveOvertoneArpRate),
        zs = MY(Ii(Wi), Ho, Math.min(0.012, Ho * 0.35)),
        Vo = eZ(Lt, Fr.waveOvertoneArpPattern, Fr.waveOvertoneArpSteps);
      if (!Vo.length) return null;
      const qi = Fr.waveOvertoneArpRate === 64 ? 1.65 : Fr.waveOvertoneArpRate === 32 ? 1.34 : 1.08,
        Qm = clampNum(Ho * qi, 0.05, wr ? 0.18 : 0.16),
        Bl = Fr.waveOvertoneWaveform,
        nd = Bl === "sawtooth" || Bl === "square" ? 2100 : 2500;
      return Vo.map((Qi, Nc) => {
        const Nv = Nc === 0 ? 1.16 : Nc % 4 === 0 ? 1.08 : Nc % 2 === 0 ? 1.02 : 0.96;
        return {
          dueTime: zs + Nc * Ho,
          freq: clampNum(ct * Qi.node.ratio, 45, 3600),
          amp: clampNum(_t * (0.18 + Qi.amount * 0.34) * Nv * ja * (wr ? 1.08 : 1), 1e-4, 0.42),
          duration: Qm,
          waveform: Bl,
          cutoff: clampNum(nd + Qi.amount * 1800, 900, 5200),
          q: 1.2 + Qi.amount * 1.8,
          prominence: 0.56 + Qi.amount * 0.26
        };
      });
    },
    Dr = (ct, _t, Lt, wr) => {
      const E = __arpEntries(ct, _t, Lt, wr);
      if (!E) return;
      ra.current.push(...E);
      const Dl = Math.max(0, ra.current.length - 384);
      Dl > 0 && ra.current.splice(0, Dl);
    },
    /* ARP-HOLD-01: the first note of a held key (Exact) plays its overtone arpeggio at once, with the same tones, plan and targets as the
   arpeggio timer, but as C11 classic-wave voices inside the gesture's hold session: the records travel with the captured note and
   the hold clock repeats them (Nodal's mechanism). The timer path (no hold, Loose, random pattern) is unchanged.
   Same source ("other"), plan, targets and length as on the timer; only the engine is C11 (c11Arp), so the clock can repeat it.
   "all" = every tone played, "none" = nothing played (the caller falls back to the timer), "part" = some played. */
    __arpNow = (ct, _t, Lt, wr, hs) => {
      if (Tt.current.waveOvertoneArpPattern === "random" || !hs) return "none";
      const E = __arpEntries(ct, _t, Lt, wr);
      if (!E) return "none";
      const Wi = Lr.current ?? i,
        now = Ii(Wi);
      let played = 0;
      for (const v of E) {
        const k = Ec("other", 1, v.amp * 1.8),
          I = [fo.current.waves, Br ? _memoryPortsRef.current.waves : null].filter(aw);
        Hm(v.freq, Math.max(0, v.dueTime - now), v.duration, v.waveform, v.amp, v.q, v.cutoff, I, {
          source: "other",
          c11Arp: !0,
          plan: k,
          prominence: v.prominence,
          intendedStartTimeSec: v.dueTime,
          holdSession: hs
        }) && played++;
      }
      return played === E.length ? "all" : played ? "part" : "none";
    },
    {
      toggleManualGridStepMute: Xh,
      setManualGridStepOffset: Ns,
      changeGridTuning: on,
      shiftGridOffsets: __shiftGridOffsets,
      getVisibleGridLines: Xn
    } = hEe({
      nexusParamsRef: Tt,
      nexusRefs: xn,
      updateNParams: Mr,
      commitResonanceCursorY: mi,
      keyboardWindowOffsetRef: ha,
      setKeyboardWindowStamp: gt
    });
  __NodalBallGrid.bind({
    paramsRef: Tt,
    updateParams: Mr,
    changeTuning: on,
    changeMode: (id) => Os(id),
    shiftGridOffsets: __shiftGridOffsets,
    mixRef: Mt,
    modeRef: Ke,
    rows: Xn,
    toggleMute: Xh,
    setOffset: Ns,
    windowOffsetRef: ha,
    keyboardMirrorRef: Eg,
    shiftWindow: Nh,
    resetWindow: () => {
      ((ha.current = 0), gt((i) => i + 1));
    }
  });
  P.useEffect(() => {
    __NodalBallGrid.publish();
  }, [et, dt]);
  (P.useEffect(() => {
    (!et.waveOvertonesEnabled || et.waveOvertoneMode === "direct") && TT(Wu, "ui-mode-disabled");
  }, [et.waveOvertonesEnabled, et.waveOvertoneMode]),
    P.useEffect(
      () =>
        phe({
          audioCtx: i,
          getAudioCtx: () => Lr.current ?? i,
          room: e,
          enabled: et.waveOvertonesEnabled && et.waveOvertoneMode !== "direct",
          refs: { waveOvertoneArpQueueRef: ra, waveOvertoneArpTimerRef: Al },
          beginTransientEvent: (ct, _t, Lt) => Ec(ct, _t, Lt),
          playScheduledTone: Hm,
          getTargets: () => [fo.current.waves, Br ? _memoryPortsRef.current.waves : null]
        }),
      [i, e, et.waveOvertonesEnabled && et.waveOvertoneMode !== "direct"]
    ),
    P.useEffect(
      () =>
        Whe({
          audioCtx: i,
          room: e,
          nexusActive: Gr,
          gridTempoBpm: J,
          quantizeGrid: H,
          quantizeReferenceBars: K,
          refs: xl,
          freqFromY: Qa,
          clamp: clampNum,
          playNexusAgentTone: Vm,
          getAudioPressureBias: wk,
          getParticlePolicy: () => ga.particles
        }),
      [
        i,
        e,
        Gr,
        J,
        H,
        K,
        et.quantizeOn,
        et.rootFollowImpulsRasterMuted,
        et.particlePreset,
        et.agentEnabled,
        et.agentVolumes,
        et.particleSystem,
        et.churchMode,
        ga.particles
      ]
    ),
    P.useEffect(() => {
      e !== "RESONANCE" || Gr || Mm();
    }, [e, Gr]));
  P.useEffect(() => {
    /* KEY-OWNER-01: a room that is parked on a room change (aria-hidden keepalive) gives its focus back, so keys go to the room on screen */ const f =
      document.activeElement;
    f &&
      f !== document.body &&
      f.closest?.('[data-package-station-keepalive],[aria-hidden="true"]') &&
      f.blur();
  }, [e]);
  const {
    setParticleSystem: Nr,
    cycleParticleSystem: Yh,
    setChurchMode: Ll,
    setGridMode: Os
  } = gEe({ nexusParamsRef: Tt, nexusRefs: xn, updateNParams: Mr, commitResonanceCursorY: mi });
  (Sge({
    audioCtx: Lr.current ?? i,
    nexusActive: Gr,
    materialLoopActive: et.materialLoopActive,
    selectedLoopMaterial: Tc,
    quantizeBpm: et.quantizeBpm,
    materialLoopTimeMode: et.materialLoopTimeMode,
    materialLoopVolume: et.materialLoopVolume,
    materialLoopSyncToBeat: et.materialLoopSyncToBeat,
    refs: Ce,
    getRhythmBus: (ct) => hi(ct, "rhythm"),
    ensureMyzelPostFxRouter: Fc,
    getForgeSend: () => er.current.forge
  }),
    ICe({
      audioCtx: Lr.current ?? i,
      nexusActive: Gr || Pl,
      rootFollowLoopActive: et.rootFollowLoopActive,
      selectedRootFollowLoop: $u,
      selectedRootFollowLoopConfig: uv,
      quantizeBpm: et.quantizeBpm,
      rootFollowLoopTimeMode: et.rootFollowLoopTimeMode,
      rootFollowLoopVolume: et.rootFollowLoopVolume,
      rootFollowLoopGranulationMode: et.rootFollowLoopGranulationMode,
      rootFollowGranularSettings: Jr(
        et.rootFollowGranularSettings,
        et.rootFollowLoopGranulationMode
      ),
      rootFollowImpulsRasterEvery: et.rootFollowImpulsRasterEvery,
      rootFollowImpulsRasterCycleDiv: et.rootFollowImpulsRasterCycleDiv,
      rootFollowImpulsRasterClockMode: et.rootFollowImpulsRasterClockMode,
      rootFollowImpulsRasterPattern: et.rootFollowImpulsRasterPattern,
      rootFollowImpulsRasterMuted: et.rootFollowImpulsRasterMuted,
      refs: Re,
      trafficRef: U,
      getRhythmBus: (ct) => hi(ct, "rhythm"),
      ensureMyzelPostFxRouter: Fc,
      getForgeSend: () => er.current.forge,
      rootFollowPreviewActive: Pl,
      rootFollowPlayfieldInside: e === "RESONANCE" && fm,
      getCurrentRootHz: Wh,
      getAudioPressureBias: wEe,
      rootFollowPolicy: ga.rootFollow,
      voiceEngineMode: jo.rootFollowVoiceEngineMode
    }),
    mZ({
      audioCtx: i,
      getLiveMasterBus: hi,
      ensureFinalMixBus: Hh,
      ensureCollectiveMemoryFx: Cl,
      releaseCollectiveMemoryFx: _releaseMemory,
      ensureTransientDriveDevice: Vi,
      ensureEnterHoldPsyFxDevice: Qu,
      releaseEnterHoldPsyFxDevice: _releaseHold,
      ensureSchwarmdeuterDevice: Uu,
      releaseSchwarmdeuterDevice: _releaseSchwarm,
      ensureMyzelPostFxRouter: Fc,
      ensurePsychedelicSpiralDevice: fi,
      releasePsychedelicSpiralDevice: _releaseSpiral,
      collectSchwarmSnapshots: lv,
      recordAudioTapSnapshot: Dm,
      setControlPerfMonitor: Ic,
      setCollectiveMemoryMonitor: tn,
      setPsychedelicSpiralMonitor: zg,
      setSchwarmMonitor: jh,
      setMyzelPostFxMonitor: Ct,
      setLiveMasterMonitor: L,
      collectiveMemoryEnabled: Br,
      collectiveMemoryWindow: dn,
      collectiveMemoryUi: aa,
      psychedelicSpiralEnabled: _a,
      psychedelicSpiralFollow: Rl,
      psychedelicSpiralUi: qu,
      transientDriveUi: Go,
      nParamsUI: et,
      myzelEnabled: xe,
      room3BodyEnabled: Je,
      myzelPostFxEnabled: qe,
      myzelPostFxGroup: rt,
      myzelPostFxDepth: ut,
      myzelPostFxParallel: at,
      droneVolume: ji,
      waveSoundEnabled: Mc,
      waveSoundVolume: ym,
      liveMasteringEnabled: A,
      liveMasteringStrength: v,
      liveMasteringGlue: R,
      liveMasteringAir: I,
      schwarmEnabled: Bm,
      schwarmUi: Ts,
      enterHoldPsyFxEnabled: Ao,
      enterHoldPsyFxUi: pi,
      liveMasterMonitor: F,
      nexusParamsRef: Tt,
      collectiveMemoryWindowRef: ws,
      collectiveFxRef: Rs,
      collectiveMemoryFramesRef: Ih,
      collectiveMemorySummaryRef: Eh,
      finalMixProbeRef: pm,
      psychedelicSpiralRef: Fh,
      psychedelicSpiralSendsRef: Cs,
      transientDriveFxRef: hm,
      transientDriveSendsRef: fo,
      enterHoldPsyFxRef: fl,
      enterHoldPsyFxSendsRef: Ac,
      schwarmdeuterRef: di,
      schwarmdeuterSendsRef: go,
      myzelPostFxRouterRef: Dn,
      room3TimbreStateRef: ci,
      myceliumSnapshotRef: ma,
      myzelGateRef: nr,
      myzelLayerModRef: po,
      room3BodyControlsRef: kt,
      myzelInterpreterMixRef: pt,
      liveMasteringRef: y,
      finalOutputTrimRef: c,
      preFxTapAnalyserRef: p,
      postFxTapAnalyserRef: f,
      monitorTapAnalyserRef: b,
      deviceEnsureFunctionsComeFromAudioDeviceRackBoundary: !0,
      controlSchedulerRuntimeBoundaryExtractedFromAppTsx: !0,
      noWaveStarterBassOrRootFollowHotPathMoved: !0,
      fullBrowserSanityRequiredAfterThisCut: !0
    }));
  const __xenRouteSyncSigRef = P.useRef("");
  P.useEffect(() => {
    const ctx = Lr.current ?? i;
    if (!ctx || ctx.state !== "running") return;
    const activeMask =
      (Br && aa.waves.enabled && (aa.waves.send > 0.002 || aa.waves.wet > 0.002) ? 1 : 0) |
      (_a && qu.waves.enabled && qu.waves.send > 0.002 ? 2 : 0) |
      (et.droneDriveOn && Go.waves.enabled && Go.waves.send > 0.002 ? 4 : 0) |
      (Ao && _o.current && pi.waveSend > 0.002 ? 8 : 0) |
      (Bm && Ts.waves.enabled && Ts.waves.send > 0.002 ? 16 : 0) |
      (qe && at > 0.002 ? 32 : 0);
    const sig = `${activeMask}|${Ao ? 1 : 0}|${_o.current ? 1 : 0}|${__XenAvalanche.held("wellenstart") ? 1 : 0}|${__XenAvalanche.held("klaviatur") ? 1 : 0}|${Br ? 1 : 0}|${_a ? 1 : 0}|${Bm ? 1 : 0}|${qe ? 1 : 0}|${et.droneDriveOn ? 1 : 0}`;
    if (__xenRouteSyncSigRef.current === sig && __xenRouteSyncSigRef.ctx === ctx) return;
    __xenRouteSyncSigRef.current = sig;
    __xenRouteSyncSigRef.ctx = ctx;
    const catalog = __XenP3CPrepareWaveFX({
      ctx,
      activeMask,
      enterHoldPsyFxEnabled: Ao,
      enterHoldActive: _o.current,
      get transientDriveWaves() {
        return fo.current.waves;
      },
      get psychedelicSpiralWaves() {
        return Cs.current.waves;
      },
      get collectiveMemoryWaves() {
        return Br ? _memoryPortsRef.current.waves : null;
      },
      get enterHoldPsyFxWaves() {
        return Ac.current.waves;
      },
      get schwarmdeuterWaves() {
        return go.current.waves;
      },
      get myzelPostFxWaves() {
        return er.current.waves;
      },
      ensureCollectiveMemoryFx: Cl,
      ensurePsychedelicSpiralDevice: fi,
      ensureTransientDriveDevice: Vi,
      ensureEnterHoldPsyFxDevice: Qu,
      ensureSchwarmdeuterDevice: Uu,
      ensureMyzelPostFxRouter: Fc
    });
    if (catalog) {
      const base = hi(ctx, "space");
      for (const lane of ["wave", "keyboard"]) {
        // Use precisely the same prepared output chain as the actual Wave/Keyboard note.
        // The former bare control bus and hold-wrapped event bus alternated, repeatedly
        // disconnecting the live Nodal worklet and producing sample-boundary edits.
        const main = __XenLoopRec.route(ctx, lane, base);
        const holdName = lane === "keyboard" ? "klaviatur" : "wellenstart";
        const useHold = __XenAvalanche.held(holdName);
        const destination = useHold ? __XenAvalanche.route(ctx, holdName, main) : main;
        const targets = useHold
          ? __XenAvalanche.targets(ctx, holdName, catalog.targets)
          : catalog.targets;
        __XenNodalSurfaces.publishRoute(lane, destination, targets, ctx);
      }
    }
    {
      // Prepare shared routes for all engines on the control path.
      __XenP3CPrepareParticleFX(
        {
          ctx,
          ensureCollectiveMemoryFx: Cl,
          ensurePsychedelicSpiralDevice: fi,
          ensureTransientDriveDevice: Vi,
          ensureSchwarmdeuterDevice: Uu,
          ensureMyzelPostFxRouter: Fc
        },
        () => ({
          transientDriveParticles: fo.current.particles,
          psychedelicSpiralParticles: Cs.current.particles,
          collectiveMemoryParticles: Br ? _memoryPortsRef.current.particles : null,
          schwarmdeuterParticles: go.current.particles,
          myzelPostFxParticles: er.current.particles
        })
      );
    }
  });
  P.useEffect(() => {
    __XenNodalSurfaces.configure({
      readSourceOctaves: __XenOctaves.snapshot,
      readWaveGridParams: () => __xenLiveGridParams(Tt.current),
      readParticleGridAgents: () => xn.current.agents,
      readWaveGridLines: () => Xn(),
      readWaveGridFrequencies: () =>
        __xenGridMuted(Tt.current)
          ? __xenEmptyGrid
          : Fx(
              Tt.current.gridBase,
              Tt.current.gridTuning,
              Tt.current.manualGridMutedSteps ?? [],
              Tt.current.manualGridStepOffsets ?? []
            ),
      readKeyboardGridFrequencies: () => {
        const p = __xenLiveGridParams(Tt.current);
        return uw(
          p.gridBase,
          p.gridTuning,
          p.manualGridMutedSteps ?? [],
          p.manualGridStepOffsets ?? []
        );
      },
      gridFrequencyToWaveBase: (frequency) => Qa(Zs(frequency)),
      readWaveGridTopFrequency: () => Qa(0),
      readWaveBaseFrequency: () => Qa(xn.current.cursorY),
      resolveWaveFrequency: (baseFreq, isSector, octaveHeld, sourceLane = "wave") =>
        zhe({ baseFreq, isSector, octaveHeld, sourceLane }).playbackFreq,
      resolveParticleFrequency: (root, ratio) =>
        NT({ rootFreq: root, ratio, minHz: 80, maxHz: 2400 }).playbackFreq,
      getContext: () => Lr.current ?? i,
      ensureReady: Bs,
      getOutput: Hh,
      prepareRoute: (lane, ctx) => ({
        main: lane === "wave" || lane === "keyboard" ? hi(ctx, "space") : Hh(ctx),
        aux: []
      }),
      acquire: (lane, cost, ctx) => {
        const runtime = hl.current;
        if (!runtime || ctx.state !== "running" || !runtime.canAdmitVoice(lane)) return null;
        const event = runtime.beginEvent(lane, 1, 1);
        if (event.maxVoices < 1) return null;
        const ticket = runtime.admitVoice(event, 1);
        if (!ticket) return null;
        let released = false;
        return {
          release() {
            if (!released) {
              released = true;
              runtime.releaseVoice(ticket);
            }
          }
        };
      },
      onError: () => {}
    });
    const __xenColdStartup = Boolean(
      window.__XenBoot?.scheduleCold &&
      !window.__XenBoot.state().ready &&
      (!i || i.state !== "running")
    );
    const __xenChoose = (lane, id) => __XenNodalSurfaces.select(lane, id).catch(() => {});
    let __xenColdCancel = null;
    if (__xenColdStartup) {
      __xenColdCancel = window.__XenBoot.scheduleCold(
        [
          ["particle", et.particlePreset],
          ["wave", Ou],
          ["keyboard", et.keyboardHoldSoundPreset ?? Ou]
        ],
        __xenChoose
      );
    } else {
      __xenChoose("particle", et.particlePreset);
      __xenChoose("wave", Ou);
      __xenChoose("keyboard", et.keyboardHoldSoundPreset ?? Ou);
    }
    if (i?.state === "running") {
      void __XenNodalSurfaces.prepareHold("wave", et.waveStarterHoldSoundPreset);
      void __XenNodalSurfaces.prepareHold("keyboard", et.keyboardHoldSoundPreset);
    }
    if (et.keyboardHoldSoundPreset?.startsWith("sample:") && i?.state === "running")
      bw(et.keyboardHoldSoundPreset.slice(7), i).catch(() => {});
    /* MOD-SYNTH-01: warm active direct synths (Psy Lab, Desktop VST3/MPE, custom providers) on all three lanes and release unused engines */
    for (const [__lane, __snd] of [
      ["wave", Ou],
      ["keyboard", et.keyboardHoldSoundPreset],
      ["particle", et.particlePreset]
    ]) {
      if (typeof __XenSynthRegistry !== "undefined") {
        if (__XenSynthRegistry.isDirectProvider(__snd)) {
          if (i?.state === "running") __XenSynthRegistry.warm(__lane, __snd);
        }
        __XenSynthRegistry.dropExcept(__lane, __snd);
      } else {
        if (__XenPsyLab.isId(__snd)) {
          if (i?.state === "running") __XenPsyLab.warm(__lane, __snd);
        } else __XenPsyLab.drop(__lane);
      }
    }
    return () => {
      __xenColdCancel?.();
    };
  }, [
    i,
    et.particlePreset,
    Ou,
    et.keyboardHoldSoundPreset,
    et.waveStarterHoldSoundPreset,
    __nodalLibraryEpochState[0]
  ]);
  /* STEMS-01: where the stem recorder finds the Live Room mixer (role gains before the master chain); read on demand, nothing runs while idle */ P.useEffect(() => {
    globalThis.__XenLiveStemSource = {
      get: () =>
        Gr
          ? {
              ctx: Lr.current ?? i,
              roleGains: y.current?.roleGains,
              splices: y.current?.splices,
              inputs: y.current?.inputs,
              premaster: y.current?.premaster,
              sounds: {
                waveStarter: Tt.current?.waveStarterHoldSoundPreset || fa.current?.preset,
                keyboard: Tt.current?.keyboardHoldSoundPreset
              }
            }
          : null
    };
    return () => {
      try {
        delete globalThis.__XenLiveStemSource;
      } catch {}
    };
  }, [i, Gr]);
  /* ROOM5-12 / MOD-SYNTH-01: the cursor of the Live Room drives glissando for Psy Lab, Desktop VST3 MPE, and custom synths */ P.useEffect(() => {
    const __cursorApi = {
      hz: () => Qa(dO(xn).cursorY),
      arrows: () => bh.current,
      /* PSY-X: the pointer's X now, with the timbre-gradient setting (a held note follows it) */
      grad: () => ({
        x: Number.isFinite(Sn.current?.x) ? Sn.current.x : dO(xn).cursorX,
        width: vr,
        tOn: Tt.current.waveTimbreGradientEnabled,
        tMode: Tt.current.waveTimbreGradientX
      }),
      /* the pointer's pitch right now: the focus cursor (no smoothing lag). PSY-GRID-01: with Snap on, the SAME snap as the Wave Starter's
    attack (xm → lZ): nearest open Grid line, muted steps of the scale are skipped (before: nearest of all lines incl. muted ones) */
      focusHz: () => {
        const y = Sn.current?.y;
        if (!Number.isFinite(y)) return 0;
        return zhe({
          baseFreq: Qa(xm(y)),
          isSector: !1,
          octaveHeld: !1,
          sourceLane: "wave",
          openKeyboardPitch: !1
        }).playbackFreq;
      },
      laneOct: (lane) => (typeof __XenOctaves === "undefined" ? 1 : __XenOctaves.factor(lane)),
      /* PSY-GRID-01: Snap on = the held note steps from Grid tone to Grid tone (as in Room V), no glide through the tones in between */
      snap: () => __xenLiveGridParams(Tt.current).lockCursorToGrid === true,
      octave: () => Nu.current === true,
      expression: () => Rc.current
    };
    if (typeof __XenSynthRegistry !== "undefined") __XenSynthRegistry.bindCursor(__cursorApi);
    else __XenPsyLab.bindCursor(__cursorApi);
    return () => {
      if (typeof __XenSynthRegistry !== "undefined") __XenSynthRegistry.bindCursor(null);
      else __XenPsyLab.bindCursor(null);
    };
  }, []);
  /* ROOM5-11 / MOD-SYNTH-01: Power off (and leaving the shell) silences every direct synth voice (Psy Lab, VST3 MPE, custom) at once */ P.useEffect(() => {
    if (!Gr) {
      if (typeof __XenSynthRegistry !== "undefined") __XenSynthRegistry.panic();
      else __XenPsyLab.panic();
      /* STEMS-01: Power off ends a running stem recording and hands over what was captured */ if (
        __XenStemRecorder.snapshot().phase === "recording"
      )
        void __XenStemRecorder.stop();
    }
    return () => {
      if (Gr) {
        if (typeof __XenSynthRegistry !== "undefined") __XenSynthRegistry.panic();
        else __XenPsyLab.panic();
      }
    };
  }, [Gr]);
  P.useEffect(() => {
    __XenNodalSurfaces.warmWaveField(Lr.current ?? i);
  }, [
    i,
    et.gridBase,
    et.gridTuning,
    et.manualGridMutedSteps,
    et.manualGridStepOffsets,
    et.particleSystem,
    et.rootFollowImpulsRasterMuted
  ]);
  P.useEffect(() => () => __XenNodalSurfaces.dispose(), []);
  /* PARTICLE-ROUTE-01: the shared particle lane (balance stage, Loop-Rec tap, instrument EQ) is built at Power, not by the first particle note in the middle of playing: graph changes while audio runs hand worklets a stale currentFrame */ P.useEffect(() => {
    const ctx = Lr.current ?? i;
    if (!Gr || !ctx || ctx.state === "closed") return;
    try {
      __XenPan.route(ctx, "particle", Hh(ctx));
    } catch {}
  }, [Gr, i]);
  const Qg = Qwe({
      audioCtx: i,
      longToneHoldRef: Sm,
      allowSecondaryStart: (ct, traceId) => kc(ct, "particle", traceId),
      getAudioCtx: () => Lr.current ?? i,
      activeScheduledTonesRef: eo,
      transientRuntimeRef: hl,
      getNoiseBuffer: () => xn.current.noiseBuffer,
      refucktorAudioGuardRef: X,
      particleRuntime: {
        getParticlePreset: () => Tt.current.particlePreset,
        getParticleSourceGeneration: () => Tt.current.__xenParticleSourceRevision ?? 0,
        getParticleGradientX: () => Tt.current.particleGradientX,
        getParticleGradientY: () => Tt.current.particleGradientY,
        getParticleSampleProfileMode: () => Tt.current.particleSampleProfileMode
      },
      particleFx: {
        ensureCollectiveMemoryFx: Cl,
        ensurePsychedelicSpiralDevice: fi,
        ensureTransientDriveDevice: Vi,
        ensureEnterHoldPsyFxDevice: Qu,
        ensureSchwarmdeuterDevice: Uu,
        ensureMyzelPostFxRouter: Fc
      },
      particleAuxTargets: {
        getTransientDriveParticles: () => fo.current.particles,
        getPsychedelicSpiralParticles: () => Cs.current.particles,
        getCollectiveMemoryParticles: () => (Br ? _memoryPortsRef.current.particles : null),
        getSchwarmdeuterParticles: () => go.current.particles,
        getMyzelPostFxParticles: () => er.current.particles
      },
      room3BodyRuntime: {
        getEnabled: () => xe,
        getBodyEnabled: () => ot.current,
        getTopologyMode: () => Ke.current,
        getDestination: () => xn.current.room3BodyExciterGain,
        getModal: () => Na.current,
        getControls: () => kt.current
      },
      beginTransientEvent: Ec,
      ensureFinalMixBus: Hh,
      getParticleOutput: (ctx, index) =>
        Number.isInteger(index) && index >= 0 && index < 32
          ? __XenPan.routeAgent(ctx, "particle:" + index, __XenPan.route(ctx, "particle", Hh(ctx)))
          : __XenPan.route(ctx, "particle", Hh(ctx)),
      recordAudioPressureCount: ea,
      recordAudioPressureAdaptiveAction: fr,
      silentHotPathSources: { wave: !0 },
      noWaveStarterPolicyOwnedHere: !0,
      noRootFollowPolicyOwnedHere: !0
    }),
    {
      playScheduledTone: Hm,
      triggerRoom3BodyExciter: bv,
      releaseHeldScheduledTones: Zh,
      playNexusAgentTone: Vm
    } = Qg,
    {
      activeParticleNodes: ef,
      toggleNexusAgent: tf,
      setAllNexusAgents: __setAllNexusAgents,
      setNexusAgentVolume: Ug
    } = fEe({
      particleSystem: et.particleSystem,
      audioCtx: i,
      audioCtxRef: Lr,
      nexusParamsRef: Tt,
      nexusRefs: xn,
      updateNParams: Mr,
      playNexusAgentTone: Vm
    }),
    { previewWavePresetSelection: za, previewParticlePresetSelectionAction: Or } = AEe({
      initAudio: Ls,
      waveSoundRuntimeRef: fa,
      nexusParamsRef: Tt,
      waveOvertoneArpQueueRef: ra,
      playWaveStartSound: zo,
      playNexusAgentTone: Vm,
      gameWidth: vr,
      gameHeight: ir
    }),
    { enterArenaWorkspace: nf, startGameRun: Wm } = IY({
      room: e,
      setRoom: t,
      gameCanvasRef: qt,
      gameRefs: Kr,
      gameActive: _i,
      setGameActive: wu,
      setGameHud: As,
      keyRef: Ia,
      arenaInterpreterRef: sm,
      getArenaInterpreterSnapshot: ku,
      setArenaSeedStatus: zi,
      initAudio: async () => {
        await Ls();
      },
      playScheduledTone: Hm,
      clampValue: clampNum
    }),
    {
      shouldEmitWellenstartHoldAudio: rf,
      shouldEmitKeyboardHoldWavePreview: Kg,
      releaseWaveStarterHoldGestureForKey: _s,
      resolveKeyboardWaveStarterSoundPreset: af,
      resolveNodalInitialHoldIdentity: mh
    } = Jxe({
      resonanceInputActive: bl,
      thunderModeEnabled: __xenThunderLane(et, "wellenstart") || __xenThunderLane(et, "klaviatur"),
      audioCtx: i,
      audioCtxRef: Lr,
      activeScheduledTonesRef: eo,
      longToneHoldRef: Sm,
      nexusParamsRef: Tt,
      nexusRefs: xn,
      gridTempoBpm: J,
      waveSoundPreset: Ou,
      freqFromY: Qa,
      playWaveStartSound: zo,
      recordAudioPressureAdaptiveAction: fr
    }),
    qm = (ct = !0, _t) => (
      __flushResonancePointerMotion(xn),
      {
        nexusActive: Gr,
        refs: xn.current,
        params: Tt.current,
        baseWaveMaxRadius: UJ,
        clampValue: clampNum,
        freqFromY: Qa,
        markWaveLaunch: _g,
        playWaveStartSound: zo,
        playAudio: ct,
        resolvePlayAudio: _t
      }
    ),
    $g = (ct, cursorAtEvent) => {
      Y2e(qm(), ct, cursorAtEvent);
    },
    yv = (ct) => {
      J2e(qm(), ct);
    };
  (Kwe({ audioCtx: i, nexusActive: Gr, nexusRefs: xn, nexusParamsRef: Tt, getLiveMasterBus: hi }),
    MPe({
      resonanceInputActive: bl,
      audioCtx: i,
      myzelEnabled: xe,
      managedLoopMaterial: dv,
      paramsRef: Tt,
      arrowStateRef: bh,
      nexusRefs: xn,
      keyboardMirrorRef: Eg,
      keyboardWindowOffsetRef: ha,
      pitchLaneStateRef: Tg,
      exportedDrumConfigs: So,
      recentLoopHotkeyEntries: Ku,
      recentRootFollowHotkeyEntries: Hg,
      rootFollowInputTargetHzRef: Sc,
      rootFollowLoopActive: !!et.rootFollowLoopActive,
      actions: {
        freqFromY: Qa,
        setSustainHoldActive: (ct) => {
          const previous = vm(ct);
          __xenSetSampleHold(Lr.current ?? i, ct);
          return previous;
        },
        setSwellHoldActive: Cc,
        setDampHoldActive: __xenSetDamp,
        setOctaveHoldActive: Am,
        setEnterHoldActive: Bh,
        releaseHeldScheduledTones: Zh,
        ensureAudioReady: Bs,
        reportAudioReadyFailure: (ct, _t) => hr("audio", "resonance-hotkey-audio-ready", ct, _t),
        ensureKeyboardPitchAudioReadyOnce: Vg,
        cycleQuantizeGrid: no,
        runEnterWaveGesture: (ct) =>
          nEe({
            ...qm(!0, ({ freq: _t }) => rf(!!ct?.isRepeat, _t)),
            playWaveStartSound: (hz, sector, opts) =>
              zo(
                __xenThunderLane(et, "wellenstart") &&
                  !String(Tt.current.waveStarterHoldSoundPreset || Ou).startsWith("nodal:")
                  ? __xenHoldPitchHz(hz, Tt.current.waveStarterHoldPitchCents, 0)
                  : hz,
                sector,
                {
                  ...opts,
                  holdSlotGain: __xenHoldSlotGain(Tt.current.waveStarterHoldSlotVolumes, 0),
                  holdSession: __XenHoldResident.peek("wellenstart:Enter"),
                  waveStarterPresetOverride: Tt.current.waveStarterHoldSoundPreset || Ou,
                  ...((Tt.current.waveStarterHoldSoundPreset || Ou)?.startsWith?.("nodal:")
                    ? mh("wellenstart", "Enter")
                    : {})
                }
              )
          }),
        shouldEmitKeyboardHoldWavePreview: Kg,
        resolveKeyboardWaveStarterSoundPreset: af,
        resolveKeyboardHoldResidentSession: (event) =>
          __XenHoldResident.peek("klaviatur:" + (event.code || event.key)),
        resolveKeyboardInitialNodalHoldOptions: (event) =>
          String(af() || "").startsWith("nodal:") ? mh("klaviatur", event.code || event.key) : {},
        releaseWaveStarterHoldGestureForKey: _s,
        updateNParams: Mr,
        triggerDirectedPulse: yv,
        previewKeyboardWindowShift: Nh,
        changeGridTuning: on,
        setGridMode: Os,
        setChurchMode: Ll,
        cycleParticleSystem: Yh,
        selectMaterialLoopDirect: mv,
        selectRootFollowLoopDirect: Qh,
        toggleMaterialLoopDirect: Xu,
        toggleRootFollowLoopDirect: Om,
        browseMaterialLoopWithUmlaut: Nm,
        browseRootFollowLoopWithUmlaut: Uh,
        toggleNexusAgent: tf,
        setAllNexusAgents: __setAllNexusAgents,
        setKeyboardWindowStamp: gt,
        getAudioPressureBias: wk,
        getActiveScheduledToneCount: () => eo.current.length,
        recordAdaptiveAction: fr,
        commitCursorY: mi,
        fastReconnectRootPitch: __xenP7389FastRootReconnect
      }
    }),
    DRe({
      myzelEnabled: xe && installationSoundEnabled,
      room: e,
      tParams: Ie,
      bassRootMode: et.bassRootMode,
      selectedResidentId: Xt,
      topologyCanvasRef: Ca,
      topologyDragRef: ta,
      topologyRefs: Ir,
      myceliumSnapshotRef: ma,
      constellationStateRef: Oo,
      topologyLoopErrorRef: ui,
      topologyLastStatusRef: vs,
      myzelPrimedYRef: yn,
      setSystemState: Ja,
      resetMyzelTopologyNodes: ro,
      primeMyzelFromY: Sl
    }),
    Jke(Gi),
    oPe({
      resonanceInputActive: bl,
      myzelEnabled: xe,
      bassRootMode: et.bassRootMode,
      nexusParamsRef: Tt,
      nexusArrowRef: bh,
      nexusRefs: xn,
      focusCursorLastInputRef: na,
      gameWidth: vr,
      clampValue: clampNum,
      commitCursorY: mi,
      audioCtx: i,
      nexusActive: Gr
    }));
  const {
    installationSharedFieldActive: of,
    installAttractCursor: UR,
    installAttractOscillatorBall: KR
  } = Oi;
  (v2e({
    audioCtx: i,
    nexusActive: Gr,
    resonanceInputActive: bl,
    myzelEnabled: xe && installationSoundEnabled,
    tParams: Ie,
    nParamsUI: et,
    myzelBallMode: St,
    myzelNodeMode: Et,
    myzelDriveEnabled: tt,
    myzelInterpreterMix: Ne,
    installationSharedFieldActive: of,
    myceliumSnapshotRef: ma,
    myceliumDroneAmountRef: cl,
    myceliumDroneModRef: ka,
    myzelGateRef: nr,
    myzelLayerModRef: po,
    installationSharedFieldActiveRef: _e,
    keyboardWindowOffsetRef: ha,
    setKeyboardWindowStamp: gt,
    commitResonanceCursorY: mi,
    nexusRefs: xn,
    nexusParamsRef: Tt,
    impactDecayOn: ml,
    waveLaunchAtRef: Fu,
    waveImpactDecayRef: Tu,
    resetResonanceActionHolds: ks,
    releaseHeldScheduledTones: Zh
  }),
    Xwe({ room: e, nexusActive: Gr, audioCtx: i, nexusRefs: xn }),
    q2e({
      room: e,
      nexusActive: Gr,
      audioCtx: i,
      getLiveMasterBus: hi,
      ensureDroneGraphRouting: El,
      nexusRefs: xn,
      nexusParamsRef: Tt,
      applyRealtimeDroneOvertones: Yu,
      nexusCanvasRef: dl,
      myceliumDroneModRef: ka,
      myzelEnabled: xe,
      myzelLayerModRef: po,
      myzelGateRef: nr,
      room3BodyEnabled: Je,
      room3TimbreStateRef: ci,
      droneVolume: ji,
      resonanceFieldStepClockRef: le,
      installationSharedFieldActive: of,
      topologyRefs: Ir,
      installationFieldConfigRef: un,
      performanceCrisisRuntimePolicy: ga,
      audioCtxRef: Lr,
      playNexusAgentTone: Vm,
      gridTempoBpm: J,
      quantizeGrid: H,
      particleQuantizeReferenceBars: K,
      quantizeAnchorRef: Pc,
      waveCollisionQueueRef: Hu,
      focusCursorRef: Sn,
      getVisibleGridLines: Xn,
      activeGridLineFreqRef: Sh,
      activeGridLineSinceRef: vh,
      previousGridLineFreqRef: dm,
      previousGridLineAtRef: Fg,
      keyboardWindowOffsetRef: ha
    }),
    $we({
      audioCtx: i,
      nexusActive: Gr,
      nexusRefs: xn,
      droneVolume: ji,
      nParamsUI: et,
      myzelEnabled: xe,
      myzelGateRef: nr,
      myzelLayerModRef: po,
      myceliumDroneModRef: ka,
      room3BodyEnabled: Je,
      room3BodyControls: Xe,
      room3TimbreStateRef: ci,
      room3ModalStateRef: Na
    }));
  const Sv = P.useCallback(() => kl.ownsBeatRef.current, [kl.ownsBeatRef]);
  (xIe({
    audioCtx: i,
    nexusActive: Gr,
    ensureDrumMixBus: qR,
    freqFromY: Qa,
    myceliumSnapshotRef: ma,
    bassNoteAction: {
      nexusParamsRef: Tt,
      ensureFinalMixBus: Hh,
      enterHoldPsyFxEnabled: Ao,
      enterHoldRef: _o,
      ensureEnterHoldPsyFxDevice: Qu,
      enterHoldPsyFxSendsRef: Ac
    },
    myzelLayerStepAction: {
      nexusRefs: xn,
      myzelEnabled: xe,
      myzelTopologyModeRef: Ke,
      bassRootMode: et.bassRootMode,
      bassRootHz: et.bassRootHz,
      readInterpreterMyzelBaseHz: wm,
      ensureMyzelSynth: zm,
      myceliumSnapshotRef: ma,
      myzelStep16ths: be,
      myzelLayerModRef: po,
      myzelGateRef: nr,
      intensityGlobal: Ie.intensityGlobal,
      myzelBallMode: St,
      myzelNodeMode: Et,
      myzelPattern: Ge,
      myzelInterpreterMix: Ne,
      readActiveDroneOvertoneMix: Gh
    },
    boundaryPorts: {
      rhythmForgeDrumPatternRef: Lg,
      rhythmForgeBassPatternRef: Bg,
      rhythmForgeDrumBarIndexRef: Dg,
      rhythmForgeBassBarIndexRef: Ng,
      rhythmForgeSeedRef: wh,
      psyBassPatternRef: Og,
      psyBassBarIndexRef: Rh,
      bassClipPlaybackCacheRef: mm,
      bassClipBarRootRef: Bu,
      readBassClipById: eH,
      scheduleStableRhythmMetronomePulse: ce
    },
    schedulerLoop: {
      nexusParamsRef: Tt,
      nexusRefs: xn,
      selectedExportedDrumConfig: wl,
      clearStableRhythmMetronomeTimeouts: ge
    },
    stableRhythmLaneSchedulerEffectExtractedFromAppTsx: !0,
    reactLifecycleNowHookOwned: !0,
    appStillSuppliesEffectInputs: !0,
    schedulerLoopStillProbeOwned: !0,
    hotPathAddsNoPerStepBuilder: !0,
    browserFunctionalSanityRequiredAfterThisCut: !0,
    readStableMusicLaneBeatWorkletOnly: Sv
  }),
    Tpe({
      installationAudible: xe && installationSoundEnabled,
      installationHumMuted: __installationHumMuted,
      audioCtx: i,
      nexusActive: Gr,
      nexusRefs: xn,
      myzelEnabled: xe,
      myzelTopologyMode: Ze,
      myzelTopologyModeRef: Ke,
      nParamsUI: { bassRootMode: et.bassRootMode, bassRootHz: et.bassRootHz },
      getInterpreterMyzelBaseHz: wm,
      getLiveMasterBus: hi,
      ensureMyzelSynth: zm,
      refs: {
        myceliumSnapshotRef: ma,
        myzelCentralColorMixerRef: an,
        nodalDeviceMatrixRef: Pt,
        myzelAudioFieldEnvelopeRef: li,
        semanticInteractionEnvelopeRef: xr,
        topologicalResonatorEnvelopeRef: pa,
        myzelLayerModRef: po,
        myzelInterpreterMixRef: pt,
        myzelGateRef: nr,
        myzelFieldSpaceBoostRef: Ss,
        myzelLegacyAudioRef: Fe,
        myzelInstallationMixRef: Mt,
        installationSharedFieldActiveRef: _e,
        installationFieldConfigRef: un
      },
      policies: {
        myzelDriveEnabled: tt,
        droneMinFreq: kx,
        droneMaxFreq: Up,
        isInstallationResidentBallCouplingActive: yte
      }
    }),
    NRe({
      audioCtx: i,
      nexusActive: Gr,
      nexusRefs: xn,
      room3BodyEnabled: Je,
      myzelTopologyMode: Ze,
      myzelEnabled: xe && installationSoundEnabled,
      nParamsUI: {
        bassRootMode: et.bassRootMode,
        bassRootHz: et.bassRootHz,
        dronePreset: et.dronePreset
      },
      myceliumSnapshotRef: ma,
      myzelGateRef: nr,
      room3BodyControlsRef: kt,
      myzelInterpreterMixRef: pt,
      myzelPrimedYRef: yn,
      room3ModFieldRef: Ni,
      room3TimbreStateRef: ci,
      room3ModalStateRef: Na,
      room3BodyEnabledRef: ot,
      myzelTopologyModeRef: Ke,
      room3BodyCurveRef: ul,
      getLiveMasterBus: hi
    }),
    p2e({
      setDronePreset: $h,
      updateNParams: Mr,
      setDroneVolume: Du,
      setWaveSoundVolume: gl,
      setWaveSoundPreset: _u
    }));
  const __xenDroneVolumeLoaded = P.useRef(false);
  P.useEffect(() => {
    if (!__xenDroneVolumeLoaded.current) {
      __xenDroneVolumeLoaded.current = true;
      return;
    }
    __xenDronePersist.saveVolume(ji);
  }, [ji]);
  const {
      activeMyzelRootHz: $R,
      selectedResidentNode: xv,
      residentBaseHz: Yg,
      residentAddFrequencyHz: sf,
      appResonanceChromeRuntimeArgs: Jg
    } = $de({
      display: {
        resonanceStatus: {
          particleSystem: et.particleSystem,
          churchMode: et.churchMode,
          gridTuning: et.gridTuning,
          gridMode: et.gridMode,
          manualGridMutedSteps: et.manualGridMutedSteps,
          manualGridStepOffsets: et.manualGridStepOffsets,
          activeParticleNodeCount: ef.length,
          agentEnabled: et.agentEnabled,
          bassRootMode: et.bassRootMode,
          bassRootHz: et.bassRootHz
        },
        topologyResident: {
          getInterpreterMyzelBaseHz: wm,
          residentSystem: ft.residentSystem,
          selectedResidentId: Xt,
          topologyNodes: Ir.current.nodes,
          residentAddFrequencySlider: hn
        },
        keyboardWindow: { gridBase: et.gridBase, keyboardWindowOffset: ha.current }
      },
      header: xme({
        room: e,
        recordingActive: Ea.recordingActive,
        recordingDurationLabel: Ea.recordingTake.formatDuration(Ea.recordingState.durationMs),
        onToggleRecordingFromHeader: Wg,
        onDiscardRecordingFromHeader: discardRecordingFromHeader,
        logoMarkerPulses: Ea.logoMarkerPulses,
        xenpolarShortcutActive: o,
        addLogoMarker: () => Ea.addRecordingMarker("logo"),
        setFamilyRequestedActive: r,
        setRoom: t,
        setXenpolarView: Cu
      }),
      status: Ame({
        nParamsUI: et,
        cursorHudHz: je,
        materialLoopName: Tc?.name ?? null,
        rootFollowLoopName: $u?.name ?? null,
        onOpenMaterialLoopManager: void 0,
        onOpenRootFollowLoopManager: void 0,
        onOpenDrumPatternManager: void 0,
        onOpenBassPatternManager: void 0,
        resonanceActionBadges: Lh,
        driveActive: tt,
        onToggleEcho: () => Mr({ echoOn: !Tt.current.echoOn }),
        formatHzCompact: wP
      }),
      sideRails: Mme({
        isRecording: Ea.recordingActive,
        sideMarkerPulses: Ea.sideMarkerPulses,
        scrollbarInsetPx: yl,
        addSideMarker: () => Ea.addRecordingMarker("side"),
        triggerSideMarkerPulse: Ea.triggerSideMarkerPulse
      }),
      grooveStatus: wme({ exportedDrumConfigs: So, nParamsUI: et })
    }),
    { previewPendingCustomResident: Mv } = xEe({
      ensureAudioReady: Bs,
      residentAddFrequencyHz: sf,
      customResidentSoundPreset: fn,
      customResidentElasticPitch: Ut,
      installationFieldConfigRef: un,
      playNexusAgentTone: Vm
    }),
    Zg = qpe({
      room3Topology: se,
      residentBaseHz: Yg,
      residentAddFrequencyHz: sf,
      particleSoundsMuted: et.particleMute,
      setMyzelModeAndPower: xo,
      setRoom: t,
      updateNParams: Mr,
      nodalAudio: {
        room: e,
        ensureReady: Bs,
        getContext: () => Lr.current ?? i,
        getOutput: Hh,
        acquire: (cost) =>
          acquireNodalPreviewAdmission(
            {
              context: Lr.current ?? i,
              runtime: hl.current,
              allowStart: (ctx) =>
                ctx.state === "running" &&
                (e !== "TOPOLOGY" || Ze !== "installation" || installationSoundEnabled),
              activeTones: eo
            },
            cost
          )
      }
    }),
    {
      toggleInstallResidents: wv,
      setInstallResidentVolumeLevel: Rv,
      setInstallResidentSystemValue: Cv,
      setInstallResidentModeValue: XR,
      openInstallationTopologyRoom: kv,
      installationSharedFieldController: Bc
    } = Zg,
    {
      materialTrackPanelProps: Pv,
      burstDiagnosticsPanelProps: lf,
      performanceCrisisPanelProps: cf,
      resonanceControlRuntimeProps: Iv,
      particleSystemRuntimeProps: eb
    } = Yme(
      rpe({
        materialTrack: {
          nParamsUI: et,
          updateNParams: Mr,
          metronomePulse: Gi.metronomePulse,
          enterArenaWorkspace: nf,
          exportedDrumConfigs: So,
          selectedExportedDrumConfig: wl,
          renameSelectedDrumConfig: Pm,
          removeSelectedDrumConfig: Im,
          materialLoopPanelProps: qh,
          previewSource: {
            myceliumSnapshotRef: ma,
            audioCtx: i,
            nexusRefs: xn,
            rhythmForgeSeedRef: wh
          }
        },
        burstDiagnostics: {
          audioTapMonitor: T,
          audioBurstRecorder: N,
          audioPairTherapistStatus: W,
          rootFollowHealth: hv,
          activeStressScenarioId: j.activeStressScenarioId,
          onChangeStressScenarioId: j.setActiveStressScenarioId,
          workspacePackageActivationReport: fv,
          audioBurstRuntime: j,
          exportContextSource: {
            room: e,
            liveMasteringEnabled: A,
            gridTempoBpm: J,
            quantizeGrid: H,
            particleQuantizeReferenceBars: K,
            materialLoopActive: et.materialLoopActive,
            waveSoundEnabled: Mc
          },
          recovery: {
            onRunAudioPairTherapistReset: Gm,
            onClearRootFollowBrowserState: Zu,
            onReactivateRootFollowFromPackage: Kh
          }
        },
        performanceCrisis: {
          uiPolicyState: jo,
          rootFollowGranulationSource: { nParamsUI: et, updateNParams: Mr },
          audioBurstRecorder: N
        },
        resonanceControl: {
          state: {
            nParamsUI: et,
            droneVolume: ji,
            transientDriveUi: Go,
            quantizeGrid: H,
            particleQuantizeReferenceBars: K,
            gridTempoBpm: J,
            quantizeStepMs: te,
            myzelEnabled: xe,
            myzelStep16ths: be,
            installationFieldConfig: ft
          },
          gridAndTuning: {
            updateNParams: Mr,
            setChurchMode: Ll,
            changeGridTuning: on,
            setGridMode: Os,
            getTuningSteps: Zd,
            commitResonanceCursorY: mi,
            setQuantizeGrid: q,
            setParticleQuantizeReferenceBars: Y,
            setGridTempoBpm: Ml
          },
          trafficRefs: {
            nexusRefs: xn,
            quantizeAnchorRef: Pc,
            waveCollisionQueueRef: Hu,
            particleQuantizeSeenRef: Vu,
            particleQuantizeTimerRef: zh
          },
          toneActions: {
            setDroneVolume: Du,
            applyRealtimeDroneOvertones: Yu,
            updateTransientDriveSource: jg
          },
          myzelInstallation: {
            toggleMyzelEnabled: Ds,
            setMyzelStep16ths: ve,
            toggleInstallResidents: wv,
            setInstallResidentVolumeLevel: Rv,
            setInstallResidentSystemValue: Cv,
            setInstallResidentModeValue: XR,
            openInstallationTopologyRoom: kv
          }
        },
        particleSystem: {
          selection: { setParticleSystem: Nr, activeParticleNodes: ef },
          particlePresets: km,
          agentActions: {
            previewParticlePresetSelection: Or,
            toggleNexusAgent: tf,
            setAllNexusAgents: __setAllNexusAgents,
            setNexusAgentVolume: Ug
          }
        }
      })
    ),
    YR = {
      parallelEffects: {
        resonanceFxUiState: Em,
        sharedFormatters: { formatHzCompact: wP },
        schwarmMaterialOptions: ESe,
        liveMastering: l
      },
      grooveBass: Pv,
      recordingTake: Ea.recordingTake,
      burstDiagnostics: lf
    },
    Ev = { setSelectedWaveOvertonePreset: bo },
    Fv = gme({
      chrome: Jg,
      auxPanels: YR,
      soundPaletteActions: Ev,
      stage: {
        activity: { nexusActive: Gr, resonanceInputIndicator: Th, setNexusActive: xc },
        canvas: { nexusCanvasRef: dl, gameWidth: vr, gameHeight: ir, spawnNexusRipple: $g },
        audioReadiness: {
          ensureAudioReady: Bs,
          prewarmAudioRuntime: Ju,
          resetResonanceTransientState: Mm,
          retireParticleTraffic: () => {
            __xenRetireParticleTraffic(xl);
            __XenNodalSurfaces.releaseParticles();
          },
          audioCtx: i
        },
        gridCursor: {
          updateNParams: Mr,
          nexusParamsRef: Tt,
          updateFocusCursor: Ps,
          activeGridDragStepRef: Za,
          activeGridDragStartYRef: vc,
          activeGridDragBaseOffsetRef: Ah,
          activeGridDragMovedRef: xh,
          getVisibleGridLines: Xn,
          yFromFreq: Zs,
          setManualGridStepOffset: Ns,
          commitResonanceCursorY: mi,
          toggleManualGridStepMute: Xh
        },
        installationGate: {
          installationSharedFieldActive: of,
          installationSharedFieldController: Bc,
          nexusRefs: xn,
          setPlayfieldCursorInside: gm
        }
      },
      soundPalette: {
        presetMenus: { waveSoundPresets: ju },
        waveControls: {
          waveSoundPreset: Ou,
          waveSoundEnabled: Mc,
          setWaveSoundEnabled: bm,
          waveSoundVolume: ym,
          setWaveSoundVolume: gl,
          setDronePreset: $h,
          setWaveSoundPreset: _u,
          previewWavePresetSelection: za
        },
        overtoneControls: {
          activeOvertoneMixer: lm,
          setActiveOvertoneMixer: cm,
          selectedWaveOvertonePreset: Rm,
          applyWaveOvertonePreset: Mo,
          setWaveOvertone: Tl,
          setDroneOvertone: gv
        }
      },
      corePanels: { resonanceControl: Iv, particleSystem: eb }
    }),
    Tv = Sme({
      contracts: { room3Topology: se, room3RuntimeEntry: Zg },
      topology: {
        handoffScene: {
          freqFromY: Qa,
          selectedLoopHandoffProfile: Lc,
          selectedLoopMaterial: Tc,
          summarizeHandoffProfile: Dee,
          setFamilyRequestedActive: r,
          setRoom: t,
          activeMyzelRootHz: $R
        },
        runtimeScene: {
          setMyzelModeAndPower: xo,
          toggleMyzelEnabled: Ds,
          resetMyzelTopologyNodes: ro,
          installationSoundEnabled,
          onToggleInstallationSound: Ds
        }
      },
      installation: {
        deviceScene: {
          particleSoundsMuted: et.particleMute,
          onNodalDeviceEnabledChange: vl,
          onNodalDeviceAmountChange: Cm,
          onNodalDeviceTargetChange: zu
        },
        residentScene: {
          previewPendingCustomResident: installationSoundEnabled ? Mv : () => {},
          selectedResidentNode: xv,
          residentBaseHz: Yg,
          residentAddFrequencyHz: sf
        }
      },
      viewport: {
        xenpolarScene: {
          familyRequestedActive: n,
          installationSharedFieldController: Bc,
          xenpolarView: ho,
          setXenpolarView: Cu,
          resonanzwandererStatus: Pu,
          resonanzwandererBusy: Iu,
          resonanzwandererCanExport: gh,
          handleResonanzwandererExportToXensonar: Pa,
          handleResonanzwandererExportToSpectralForge: Ms,
          handleResonanzwandererExportToSyntheticForge: Eu
        },
        gameArenaScene: {
          gameActive: _i,
          gameHud: Ru,
          gameCanvasRef: qt,
          arenaSeedStatus: xs,
          handleArenaSeedExport: fh,
          startGameRun: Wm,
          returnToXensonarHauptraum: pv
        },
        spectralForgeEntryUploadState: a
      }
    }),
    { snapshot: Lv, toggleProbe: Bv } = xSe({
      ui: et,
      tempoBpm: J,
      ensureAudioReady: Bs,
      resolveDestination: (ct) => hi(ct, "rhythm")
    }),
    tb = Upe(Tv),
    Dv = epe({
      room: e,
      setRoom: t,
      resonanceScreen: Fv,
      roomScenes: tb,
      performanceCrisisPanelProps: cf
    });
  P.useEffect(() => {
    const selected = et.drumConfigMode === "exported" ? wl : null;
    const currentEntry = JG({
      entries: nM({ drumPatterns: sw, exportedDrumConfigs: So }),
      drumConfigMode: et.drumConfigMode,
      drumPattern: et.drumPattern,
      drumConfigId: et.drumConfigId
    });
    const record = {
      label: currentEntry?.name || "Drums",
      mode: et.drumConfigMode,
      pattern: et.drumPattern,
      configId: et.drumConfigId || "",
      kit: et.drumKit,
      bpm: et.quantizeBpm,
      active: et.drumActive,
      exported: selected
        ? {
            id: selected.id,
            name: selected.name,
            presetSource: selected.presetSource,
            drumKit: selected.drumKit,
            bars: selected.bars,
            segmentsPerBar: selected.segmentsPerBar,
            segmentMarkers: selected.segmentMarkers,
            stepCount: selected.stepCount,
            laneOrder: selected.laneOrder,
            laneSteps: selected.laneSteps,
            stepPrograms: selected.stepPrograms,
            sampleSlots: __f52NormalizeSampleSlots(selected.sampleSlots),
            laneKitOverrides: selected.laneKitOverrides,
            laneSettings: selected.laneSettings,
            drumStyle: selected.drumStyle
          }
        : null,
      laneKitOverrides: et.drumLaneKits,
      drumStyle: Q9(et),
      laneSettings: et.drumLaneSettings
    };
    __mlSharedDrumMachine.cycle = (direction) => {
      __mlSharedDrumMachine.liveEdit = null;
      const next = Ace({
        drumPatterns: sw,
        exportedDrumConfigs: So,
        drumConfigMode: et.drumConfigMode,
        drumPattern: et.drumPattern,
        drumConfigId: et.drumConfigId,
        direction
      });
      if (!next) return false;
      Mr({ ...next, drumActive: et.drumActive });
      return true;
    };
    __mlSharedDrumMachine.choosePreset = (pattern) => {
      if (!sw.some((item) => item.value === pattern)) return false;
      __mlSharedDrumMachine.liveEdit = null;
      Mr({
        drumConfigMode: "preset",
        drumPattern: pattern,
        drumConfigId: "",
        drumActive: et.drumActive
      });
      return true;
    };
    __mlSharedDrumMachine.publish(record);
  }, [
    et.drumConfigMode,
    et.drumPattern,
    et.drumConfigId,
    et.drumKit,
    et.drumActive,
    et.quantizeBpm,
    et.drumLaneKits,
    et.drumLaneSettings,
    et.drumEdge,
    et.drumSoftness,
    et.drumAir,
    et.drumSnap,
    et.grooveSwing,
    et.drumDecay,
    So,
    wl,
    Mr
  ]);
  P.useEffect(() => {
    if (e !== "RESONANCE") gm(false);
  }, [e, gm]);
  P.useEffect(() => {
    if (!i) return;
    AL({
      ctx: i,
      activeMask:
        (Br && aa.waves.enabled && (aa.waves.send > 0.002 || aa.waves.wet > 0.002) ? 1 : 0) |
        (_a && qu.waves.enabled && qu.waves.send > 0.002 ? 2 : 0) |
        (et.droneDriveOn && Go.waves.enabled && Go.waves.send > 0.002 ? 4 : 0) |
        (Ao && _o.current && pi.waveSend > 0.002 ? 8 : 0) |
        (Bm && Ts.waves.enabled && Ts.waves.send > 0.002 ? 16 : 0) |
        (qe && at > 0.002 ? 32 : 0),
      ensureCollectiveMemoryFx: Cl,
      ensurePsychedelicSpiralDevice: fi,
      ensureTransientDriveDevice: Vi,
      ensureEnterHoldPsyFxDevice: Qu,
      ensureSchwarmdeuterDevice: Uu,
      ensureMyzelPostFxRouter: Fc,
      enterHoldPsyFxEnabled: Ao,
      enterHoldActive: _o.current
    });
    __wave39WarmNoise(i, xn.current.noiseBuffer);
  }, [
    i,
    Br,
    aa.waves.enabled,
    aa.waves.send,
    aa.waves.wet,
    _a,
    qu.waves.enabled,
    qu.waves.send,
    et.droneDriveOn,
    Go.waves.enabled,
    Go.waves.send,
    Ao,
    _o.current,
    pi.waveSend,
    Bm,
    Ts.waves.enabled,
    Ts.waves.send,
    qe,
    at,
    xe,
    Je
  ]); /* LIVEZONE-01/02: Live Room and Nodal Center (Art Installation) form the live zone;
   Material Forge is a cold room. Entering a cold room switches the live zone off
   through its existing owners only: the POWER off branch and the same Mycelium
   off path as "mycelium-session-engaged". The node formation is not touched and
   nothing restarts on return. A running recording asks BEFORE the switch
   (Cancel = stay). While the cold room is shown and nothing records, the live
   AudioContext is suspended after 1.5 s (tails finish first) and resumed on return. */
  const __xenLiveZoneRecording = () =>
    !!Ea.recordingActive ||
    ["arming", "armed", "recording", "finishing", "saving"].includes(
      __XenLoopRec.snapshot?.().phase
    );
  __xenMultitrackBridge.current = {
    ensureAudioReady: Bs,
    getMasterInput: (ctx) => hi(ctx, "main"),
    getLiveBpm: () => Number(Tt.current?.quantizeBpm) || null
  };
  __xenRoomLeaveGuard.current = (next) => {
    if (!__xenIsColdRoom(next) || __xenIsColdRoom(e)) return true;
    if (!Gr && !(xe || installationSoundEnabled)) return true;
    if (!__xenLiveZoneRecording()) return true;
    return window.confirm(
      "A recording is running. Switching to the Material Forge turns off the Live Room and Mycelium, so the recording would capture silence from then on.\n\nOK = switch and turn off · Cancel = stay here"
    );
  };
  /* NODAL-GATE-01 (replaces NODAL-AUTOSTART-01's start on entering): Nodal Center opens with its gate closed and Mycelium off;
   the seal on the stage (or the Mycelium button) opens it. Leaving still puts Mycelium to sleep, so every visit starts at the gate. */
  const __xenNodalPrev = P.useRef(e);
  P.useEffect(() => {
    const prev = __xenNodalPrev.current;
    __xenNodalPrev.current = e;
    if (prev === e) return;
    if (prev === "TOPOLOGY" && (xe || installationSoundEnabled)) {
      Be(!1);
      setInstallationSoundEnabled(!1);
      Ja("Mycelium offline");
    }
  }, [e]);
  const __xenLiveZonePrev = P.useRef(e),
    __xenLiveZoneSleep = P.useRef({ timer: null, ctx: null });
  P.useEffect(() => {
    const prev = __xenLiveZonePrev.current;
    __xenLiveZonePrev.current = e;
    if (prev === e) return;
    const sleep = __xenLiveZoneSleep.current;
    if (!__xenIsColdRoom(e)) {
      if (sleep.timer !== null) {
        clearTimeout(sleep.timer);
        sleep.timer = null;
      }
      const ctx = sleep.ctx;
      sleep.ctx = null;
      if (ctx && ctx.state === "suspended")
        ctx.resume().catch((error) => hr("audio", "live-zone-wake", error));
      return;
    }
    if (__xenIsColdRoom(prev)) return;
    if (xe || installationSoundEnabled) {
      Be(!1);
      setInstallationSoundEnabled(!1);
    }
    if (Gr)
      void __f447TogglePower({
        nexusRefs: xn,
        nexusActive: !0,
        audioCtx: i,
        updateNParams: Mr,
        setNexusActive: xc,
        resetResonanceTransientState: Mm,
        retireParticleTraffic: () => {
          __xenRetireParticleTraffic(xl);
          __XenNodalSurfaces.releaseParticles();
        },
        ensureAudioReady: Bs,
        prewarmAudioRuntime: Ju
      }).catch((error) => hr("audio", "live-zone-sleep", error));
    const ctx = i;
    if (!ctx || sleep.timer !== null || __xenRoomUsesLiveContext(e)) return;
    sleep.timer = setTimeout(() => {
      sleep.timer = null;
      const now = __xenLiveZonePrev.current;
      if (
        !__xenIsColdRoom(now) ||
        __xenRoomUsesLiveContext(now) ||
        ctx.state !== "running" ||
        __xenLiveZoneRecording()
      )
        return;
      sleep.ctx = ctx;
      ctx.suspend().catch((error) => {
        sleep.ctx = null;
        hr("audio", "live-zone-suspend", error);
      });
    }, 1500);
  }, [e]);
  return u.jsx(__ForgeWorkspaceVisibility.Provider, {
    value: e === "L3LAB",
    children: u.jsxs(u.Fragment, {
      children: [
        u.jsx(rue, { ...Dv }),
        e === "RESONANCE" && __f356ShowRuntimeDiagnosis()
          ? u.jsx(WRe, {
              snapshot: ue.snapshot,
              entrophonSnapshot: fe.snapshot,
              recorder: N,
              onStartRecorder: j.start,
              onStopRecorder: j.stop,
              onMarkAudibleDropout: () => {
                const ct = performance.now();
                (j.recordMarker({
                  room: e,
                  audioNowSec: i?.currentTime ?? null,
                  target: null,
                  intakeState: O.current,
                  inputPerfNowMs: ct,
                  handledPerfNowMs: ct,
                  inputQueueDelayMs: 0,
                  markerSource: "runtime-panel"
                }),
                  $j({
                    source: "runtime-panel",
                    perfNowMs: ct,
                    handledPerfNowMs: ct,
                    inputQueueDelayMs: 0,
                    audioNowSec: i?.currentTime ?? null,
                    room: e
                  }));
              },
              onTestTone: () => {
                ue.testTone();
              },
              onPanic: () => {
                ue.panic();
              },
              onDownloadDiagnostic: () => {
                ue.downloadRuntimeDiagnostic();
              }
            })
          : null,
        null,
        u.jsx(gSe, { snapshot: Lv, onToggleProbe: Bv })
      ]
    })
  });
}
