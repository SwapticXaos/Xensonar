/**
 * Voice Ownership & LRF52 Primary Routing
 *
 * Part 1 of the audio voice/RFL runtime (split with 01b_material_library_and_rfl_bank.js).
 * Manages material voice mix/pitch/pan binding, active voice leases, and LRF52 ownership.
 */

const __xenLive15Uninitialized = {};
function __xenLive15OwnedRef(create) {
  const ref = P.useRef(__xenLive15Uninitialized);
  if (ref.current === __xenLive15Uninitialized) ref.current = create();
  return ref;
}
function Wpe() {
  const [e, t] = P.useState(!1),
    [n, r] = P.useState({ tension: 0, slimLayers: 0.8, rawReality: 0.3, intensityGlobal: 0.48 }),
    [a, o] = P.useState($5),
    [i, s] = P.useState(Wl),
    [l, c] = P.useState(eI),
    [d, p] = P.useState(!0),
    [f, b] = P.useState(0),
    [g, y] = P.useState("breath"),
    [x, A] = P.useState("master"),
    [M, v] = P.useState(0.58),
    [w, R] = P.useState(0.42),
    [k, I] = P.useState(!1),
    [E, F] = P.useState(!0),
    [, L] = P.useState(null),
    [B, O] = P.useState("scanner"),
    [T, _] = P.useState("hybrid"),
    [G, j] = P.useState(4),
    [N, W] = P.useState(!0),
    [V, U] = P.useState(ay),
    [H, q] = P.useState("installation"),
    [K, Y] = P.useState(Q4),
    [J, Z] = P.useState(VA),
    [te, X] = P.useState(null),
    [Q, ne] = P.useState("New constellation"),
    [ee, ie] = P.useState(() => rI(220)),
    [de, oe] = P.useState(VA.residentSound),
    [ue, fe] = P.useState(!1),
    [he, re] = P.useState(() => Ow()),
    [le, Ae] = P.useState("Flowing Mycelium"),
    ce = P.useRef(VA),
    ge = P.useRef(!1),
    Ce = P.useRef(!0),
    Re = P.useRef(ay),
    se = P.useRef("installation"),
    xe = P.useRef(Q4),
    Be = __xenLive15OwnedRef(Ipe),
    Ie = P.useRef($5),
    Qe = P.useRef(Wl),
    Ne = P.useRef(eI),
    Ue = P.useRef(null),
    Ye = P.useRef({ particles: null, drone: null, waves: null, myzel: null, forge: null }),
    Ve = P.useRef({ drone: !1, myzel: !1 }),
    tt = P.useRef(null),
    dt = P.useRef("auto"),
    gt = P.useRef(null),
    Ge = P.useRef({ nodeIndex: null, offsetX: 0, offsetY: 0 }),
    Te = P.useRef({
      nodes: [],
      cursor: { x: 0, y: 0, vx: 0, vy: 0 },
      osc: null,
      filter: null,
      gain: null,
      fmOsc: null,
      fmGain: null
    }),
    rt = __xenLive15OwnedRef(Fd),
    lt = P.useRef({
      ratios: [1.25, 1.5, 1.875],
      tension: 0,
      brightness: 0.5,
      centroidX: 0.5,
      centroidY: 0.5,
      flux: 0
    }),
    ut = P.useRef(0.35),
    at = __xenLive15OwnedRef(() => ({ ...IT(Fd(), 0), formantWet: 0 })),
    qe = __xenLive15OwnedRef(() => ET(Fd(), 0.48, 55, "scanner", "hybrid")),
    mt = P.useRef(0),
    It = __xenLive15OwnedRef(ype),
    Ct = P.useRef(0),
    St = __xenLive15OwnedRef(ipe),
    At = __xenLive15OwnedRef(mpe),
    Et = __xenLive15OwnedRef(() => RH(Fd(), 0, ay)),
    Se = __xenLive15OwnedRef(() => dH(Fd(), Et.current, ay)),
    be = __xenLive15OwnedRef(() => PH(Fd(), 110, Se.current, Et.current)),
    ve = P.useRef({ pre: -1, post: -1 }),
    Je = P.useRef(null),
    Oe = P.useRef("Flowing Mycelium"),
    Xe = P.useMemo(() => H0.find((st) => st.id === x) ?? H0[0], [x]),
    it = P.useMemo(
      () => ({
        installationSharedFieldActive: e,
        installResidentsEnabled: J.residentsEnabled,
        installAttractCursor: J.nomadAttractors.cursor,
        installAttractOscillatorBall: J.nomadAttractors.oscillatorBall,
        installResidentWaveExcitationEnabled: J.residentWaveExcitation.sonarWaves,
        installResidentBallCouplingEnabled: J.residentBallCoupling.oscillatorBall
      }),
      [J, e, H]
    ),
    Ze = P.useMemo(
      () => ({
        installationFieldConfigRef: ce,
        installationSharedFieldActiveRef: ge,
        room3BodyEnabledRef: Ce,
        room3BodyControlsRef: Re,
        myzelTopologyModeRef: se,
        myzelInstallationMixRef: xe,
        myzelLegacyAudioRef: Be,
        myzelInterpreterMixRef: Ie,
        myzelCentralColorMixerRef: Qe,
        nodalDeviceMatrixRef: Ne,
        myzelPostFxRouterRef: Ue,
        myzelPostFxSendsRef: Ye,
        myzelPostFxConnectionsRef: Ve,
        myzelPrimedYRef: tt,
        myzelPrimedSourceRef: dt,
        topologyCanvasRef: gt,
        topologyDragRef: Ge,
        topologyRefs: Te,
        myceliumSnapshotRef: rt,
        constellationStateRef: lt,
        myceliumDroneAmountRef: ut,
        myceliumDroneModRef: at,
        myzelLayerModRef: qe,
        myzelGateRef: mt,
        myzelAudioFieldEnvelopeRef: It,
        myzelFieldSpaceBoostRef: Ct,
        semanticInteractionEnvelopeRef: St,
        topologicalResonatorEnvelopeRef: At,
        room3ModFieldRef: Et,
        room3TimbreStateRef: Se,
        room3ModalStateRef: be,
        room3BodyCurveRef: ve,
        topologyLoopErrorRef: Je,
        topologyLastStatusRef: Oe
      }),
      []
    );
  return {
    myzelEnabled: e,
    setMyzelEnabled: t,
    tParams: n,
    setTParams: r,
    myzelInterpreterMix: a,
    setMyzelInterpreterMix: o,
    myzelCentralColorMixer: i,
    setMyzelCentralColorMixer: s,
    nodalDeviceMatrix: l,
    setNodalDeviceMatrix: c,
    myzelDriveEnabled: d,
    setMyzelDriveEnabled: p,
    keyboardWindowStamp: f,
    setKeyboardWindowStamp: b,
    myzelPattern: g,
    setMyzelPattern: y,
    myzelPostFxGroup: x,
    setMyzelPostFxGroup: A,
    activeMyzelPostFxGroup: Xe,
    myzelPostFxDepth: M,
    setMyzelPostFxDepth: v,
    myzelPostFxParallel: w,
    setMyzelPostFxParallel: R,
    myzelPostFxEnabled: k,
    setMyzelPostFxEnabled: I,
    myzelFollowForgeHandoff: E,
    setMyzelFollowForgeHandoff: F,
    setMyzelPostFxMonitor: L,
    myzelBallMode: B,
    setMyzelBallMode: O,
    myzelNodeMode: T,
    setMyzelNodeMode: _,
    myzelStep16ths: G,
    setMyzelStep16ths: j,
    room3BodyEnabled: N,
    setRoom3BodyEnabled: W,
    room3BodyControls: V,
    setRoom3BodyControls: U,
    myzelTopologyMode: H,
    setMyzelTopologyMode: q,
    myzelInstallationMix: K,
    setMyzelInstallationMix: Y,
    installationFieldConfig: J,
    setInstallationFieldConfig: Z,
    selectedResidentId: te,
    setSelectedResidentId: X,
    residentConstellationName: Q,
    setResidentConstellationName: ne,
    residentAddFrequencySlider: ee,
    setResidentAddFrequencySlider: ie,
    customResidentSoundPreset: de,
    setCustomResidentSoundPreset: oe,
    customResidentElasticPitch: ue,
    setCustomResidentElasticPitch: fe,
    savedResidentConstellations: he,
    setSavedResidentConstellations: re,
    systemState: le,
    setSystemState: Ae,
    ...Ze,
    room3TopologyStateRefs: Ze,
    installationSharedFieldFlags: it
  };
}
function qpe({
  room3Topology: e,
  residentBaseHz: t,
  residentAddFrequencyHz: n,
  particleSoundsMuted: r,
  setMyzelModeAndPower: a,
  setRoom: o,
  updateNParams: i,
  nodalAudio: nodalAudio
}) {
  const {
    topologyRefs: s,
    topologyDragRef: l,
    setSelectedResidentId: c,
    setSystemState: d,
    customResidentSoundPreset: p,
    customResidentElasticPitch: f,
    residentConstellationName: b,
    savedResidentConstellations: g,
    setSavedResidentConstellations: y,
    setResidentConstellationName: x,
    installationFieldConfigRef: A,
    setInstallationFieldConfig: M,
    installationSharedFieldFlags: v
  } = e;
  const nodalBackend = useNodalInstallationBackend(P, s, {
    width: mu,
    height: tc,
    referenceHz: t,
    name: b,
    room: nodalAudio?.room,
    audio: nodalAudio
  });
  return P.useMemo(
    () => ({
      ...Ude({
        residentConfig: { topologyNodes: s.current.nodes, residentBaseHz: t },
        roomSupport: {
          refs: { topologyRefs: s, topologyDragRef: l },
          selection: { setSelectedResidentId: c },
          system: { setSystemState: d, setMyzelModeAndPower: a, setRoom: o },
          residentRuntime: {
            residentBaseHz: t,
            residentAddFrequencyHz: n,
            customResidentSoundPreset: p,
            customResidentElasticPitch: f,
            residentConstellationName: b,
            savedResidentConstellations: g,
            setSavedResidentConstellations: y,
            setResidentConstellationName: x
          },
          installationField: {
            installationFieldConfigRef: A,
            setInstallationFieldConfig: M,
            updateNParams: i
          }
        },
        installationSharedField: {
          refs: { topologyRefs: s, topologyDragRef: l },
          installState: v,
          particleState: { particleSoundsMuted: r }
        }
      }),
      nodalInstrumentBackend: nodalBackend
    }),
    [s, l, c, d, a, o, t, n, p, f, b, g, y, x, A, M, i, v, r, nodalBackend]
  );
}
function Qpe(e) {
  return {
    topologyScene: {
      ...e.topologyScene,
      room3MaterialLabel: e.topologyScene.room3TimbreState.materialLabel,
      primedY: e.topologyScene.primed.y,
      primedSource: e.topologyScene.primed.source,
      activeMyzelPostFxGroupSummary: e.topologyScene.activeMyzelPostFxGroup.summary,
      activeMyzelPostFxGroupReceivesFrom: e.topologyScene.activeMyzelPostFxGroup.receivesFrom,
      activeMyzelPostFxGroupKeepsStableBy: e.topologyScene.activeMyzelPostFxGroup.keepsStableBy
    },
    installationScene: {
      ...e.installationScene,
      selectedResidentLabel: e.installationScene.selectedResidentNode?.label ?? null,
      selectedResidentFrequencyHz: e.installationScene.selectedResidentNode?.freq ?? null
    },
    viewportScene: { ...e.viewportScene }
  };
}
function Upe({
  room3Topology: e,
  room3RuntimeEntry: t,
  topologyScene: n,
  installationScene: r,
  viewportScene: a
}) {
  return P.useMemo(
    () =>
      tde(
        Qpe({
          topologyScene: {
            topologySnapshot: e.myceliumSnapshotRef.current,
            installationSoundEnabled: n.installationSoundEnabled,
            onToggleInstallationSound: n.onToggleInstallationSound,
            room3BodyEnabled: e.room3BodyEnabled,
            room3TimbreState: e.room3TimbreStateRef.current,
            primed: { y: e.myzelPrimedYRef.current, source: e.myzelPrimedSourceRef.current },
            freqFromY: n.freqFromY,
            room3BodyMaterial: e.room3BodyControls.material,
            selectedLoopHandoffProfile: n.selectedLoopHandoffProfile,
            selectedLoopMaterial: n.selectedLoopMaterial,
            summarizeHandoffProfile: n.summarizeHandoffProfile,
            setFamilyRequestedActive: n.setFamilyRequestedActive,
            setRoom: n.setRoom,
            myzelTopologyMode: e.myzelTopologyMode,
            setMyzelModeAndPower: n.setMyzelModeAndPower,
            myzelEnabled: e.myzelEnabled,
            toggleMyzelEnabled: n.toggleMyzelEnabled,
            resetMyzelTopologyNodes: n.resetMyzelTopologyNodes,
            getMyzelEffectNodes: () => e.topologyRefs.current.nodes,
            onSetMyzelEffect: (id, type) =>
              myzelAssignEffectToNode(e.topologyRefs.current.nodes, id, type),
            systemState: e.systemState,
            activeMyzelRootHz: n.activeMyzelRootHz,
            topologyCanvasRef: e.topologyCanvasRef,
            handleTopologyCanvasMouseDown: t.handleTopologyCanvasMouseDown,
            handleTopologyCanvasMouseMove: t.handleTopologyCanvasMouseMove,
            handleTopologyCanvasMouseUp: t.handleTopologyCanvasMouseUp,
            handleTopologyCanvasContextMenu: t.handleTopologyCanvasContextMenu,
            tParams: e.tParams,
            setTParams: e.setTParams,
            myzelPostFxGroup: e.myzelPostFxGroup,
            setMyzelPostFxGroup: e.setMyzelPostFxGroup,
            myzelPostFxEnabled: e.myzelPostFxEnabled,
            setMyzelPostFxEnabled: e.setMyzelPostFxEnabled,
            myzelFollowForgeHandoff: e.myzelFollowForgeHandoff,
            setMyzelFollowForgeHandoff: e.setMyzelFollowForgeHandoff,
            myzelPostFxDepth: e.myzelPostFxDepth,
            setMyzelPostFxDepth: e.setMyzelPostFxDepth,
            myzelPostFxParallel: e.myzelPostFxParallel,
            setMyzelPostFxParallel: e.setMyzelPostFxParallel,
            activeMyzelPostFxGroup: {
              summary: e.activeMyzelPostFxGroup.summary,
              receivesFrom: e.activeMyzelPostFxGroup.receivesFrom,
              keepsStableBy: e.activeMyzelPostFxGroup.keepsStableBy
            }
          },
          installationScene: {
            myzelPattern: e.myzelPattern,
            setMyzelPattern: e.setMyzelPattern,
            myzelBallMode: e.myzelBallMode,
            setMyzelBallMode: e.setMyzelBallMode,
            myzelNodeMode: e.myzelNodeMode,
            setMyzelNodeMode: e.setMyzelNodeMode,
            myzelStep16ths: e.myzelStep16ths,
            setMyzelStep16ths: e.setMyzelStep16ths,
            myzelDriveEnabled: e.myzelDriveEnabled,
            setMyzelDriveEnabled: e.setMyzelDriveEnabled,
            room3BodyEnabledState: e.room3BodyEnabled,
            setRoom3BodyEnabled: e.setRoom3BodyEnabled,
            setMyzelInterpreterMix: e.setMyzelInterpreterMix,
            setMyzelCentralColorMixer: e.setMyzelCentralColorMixer,
            nodalDeviceMatrix: e.nodalDeviceMatrix,
            onNodalDeviceEnabledChange: r.onNodalDeviceEnabledChange,
            onNodalDeviceAmountChange: r.onNodalDeviceAmountChange,
            onNodalDeviceTargetChange: r.onNodalDeviceTargetChange,
            setRoom3BodyControls: e.setRoom3BodyControls,
            myzelInterpreterMix: e.myzelInterpreterMix,
            myzelCentralColorMixer: e.myzelCentralColorMixer,
            room3BodyControls: e.room3BodyControls,
            setMyzelInstallationMix: e.setMyzelInstallationMix,
            myzelInstallationMix: e.myzelInstallationMix,
            installationFieldConfig: e.installationFieldConfig,
            particleSoundsMuted: r.particleSoundsMuted,
            toggleInstallNomadAttractor: t.toggleInstallNomadAttractor,
            toggleInstallResidents: t.toggleInstallResidents,
            setInstallResidentVolumeLevel: t.setInstallResidentVolumeLevel,
            setInstallResidentSystemValue: t.setInstallResidentSystemValue,
            setInstallResidentModeValue: t.setInstallResidentModeValue,
            toggleInstallResidentWaveExcitation: t.toggleInstallResidentWaveExcitation,
            toggleInstallResidentBallCoupling: t.toggleInstallResidentBallCoupling,
            setInstallParticleSoundMode: t.setInstallParticleSoundMode,
            setInstallResidentSoundPreset: t.setInstallResidentSoundPreset,
            setInstallResidentElasticPitch: t.setInstallResidentElasticPitch,
            customResidentSoundPreset: e.customResidentSoundPreset,
            customResidentElasticPitch: e.customResidentElasticPitch,
            setCustomResidentSoundPreset: e.setCustomResidentSoundPreset,
            setCustomResidentElasticPitch: e.setCustomResidentElasticPitch,
            previewPendingCustomResident: r.previewPendingCustomResident,
            selectedResidentNode: r.selectedResidentNode,
            residentBaseHz: r.residentBaseHz,
            residentAddFrequencyHz: r.residentAddFrequencyHz,
            setResidentAddFrequencySlider: e.setResidentAddFrequencySlider,
            addInstallationResident: t.addInstallationResident,
            residentConstellationName: e.residentConstellationName,
            setResidentConstellationName: e.setResidentConstellationName,
            savedResidentConstellations: e.savedResidentConstellations,
            saveCurrentResidentConstellation: t.saveCurrentResidentConstellation,
            loadResidentConstellation: t.loadResidentConstellation,
            deleteResidentConstellation: t.deleteResidentConstellation
          },
          viewportScene: a
        })
      ),
    [e, t, n, r, a]
  );
}
function Kpe(e) {
  return {
    resetMyzelTopologyNodes: () => {
      ((e.topologyRefs.current.nodes = Gpe(220, e.topologyWidth, e.topologyHeight)),
        kS(
          e.topologyRefs.current.nodes,
          220,
          e.installationFieldConfig.residentSystem,
          e.installationFieldConfig.residentMode
        ));
    },
    setMyzelModeAndPower: (mode) => {
      e.topologyLoopErrorRef.current = null;
      e.setMyzelTopologyMode(mode);
      e.setSystemState(
        mode === "sounddesign" ? "Nodal Sounddesign" : "Art Installation · Resident Constellations"
      ); /* mode navigation preserves power, constellation and timbre */
    },
    toggleMyzelEnabled: () => {
      if (!e.isInNodalRoom()) {
        e.openMyzelRoom();
        return;
      }
      e.topologyLoopErrorRef.current = null;
      const on = !e.myzelEnabled;
      e.setMyzelEnabled(on);
      e.setInstallationSoundEnabled(on);
      e.setSystemState(on ? "Mycelium active" : "Mycelium offline");
      if (on) e.ensureMyzelAudioReady();
    }
  };
}
const IH = "__XENSONAR_WAVE_STARTER_SPECIAL_PATH_ISOLATION__",
  oM = {
    holdGestureLoopWorkletBridge: !0,
    holdGestureLegacyFallback: !0,
    deferredSlot: !0,
    staleFailoverCandidates: !0,
    workletShadowMirroring: !0,
    liveReports: !0
  };
function $pe(e) {
  return e?.specialPathIsolation ?? oM;
}
function EH(e) {
  const t = e?.specialPathIsolation;
  return t
    ? {
        holdGestureLoopWorkletBridge: t.holdGestureLoopWorkletBridge === !0,
        holdGestureLegacyFallback: t.holdGestureLegacyFallback === !0,
        deferredSlot: t.deferredSlot === !0,
        staleFailoverCandidates: t.staleFailoverCandidates === !0,
        workletShadowMirroring: t.workletShadowMirroring === !0,
        liveReports: t.liveReports === !0
      }
    : { ...oM };
}
function Xpe(e) {
  const t = EH(e);
  return (typeof window < "u" && (window[IH] = t), t);
}
function FT() {
  if (typeof window > "u") return oM;
  const e = window[IH];
  return e && typeof e == "object" ? e : oM;
}
function Ype() {
  return EH({ specialPathIsolation: FT() });
}
const au = "balanced",
  FH = "legacy",
  L2 = (e) => {},
  Jpe = (e) => {},
  Zpe = (e) => {},
  ehe = (e) => {},
  X4 = (e) => {},
  Y4 = (e) => {},
  J4 = (e) => {},
  the = (e) => {};
function nhe(e) {
  const t = [16, 24, 27, 32, 64].includes(e ?? 16) ? String(e ?? 16) : "other";
  return {
    stylePresetId: au,
    particlePresetId: au,
    waveStarterPresetId: au,
    rootFollow: {
      sourcePresetId: au,
      quantization: {
        mode: "fallback",
        grid: "32",
        customSegmentsPerBar: 32,
        fallbackPressureFloor: 0.72,
        fallbackFullPressure: 0.94,
        holdLastValidUnderLoad: !0,
        catchUpOnGrid: !0
      },
      overloadStrategy: "continue-last-valid",
      preserveTransportContinuity: !0,
      preserveLastValidPitch: !0,
      densityReductionUnderLoad: 0.12,
      lateGrainStrategy: "smear",
      staleWindowMs: 96,
      preventCatchUpStorm: !0,
      voiceEngineMode: FH
    },
    particles: {
      passThroughCount: 5,
      denseFrameMaxIntents: 10,
      strongGainThreshold: 0.68,
      diversityBonus: 0.075,
      staleWindowMs: 32,
      catchUpStrategy: "smear",
      timeBasis: "hybrid",
      intentMode: "diverse",
      crisisMode: "quantization-loosening",
      smoothBeforeThin: !0,
      maxMicroDelayMs: 14,
      pyramidMaxSubdivision: 1,
      liberationMaxEventsPerWindow: 6,
      ambientMotion: {
        mode: "gentle",
        enabled: !0,
        minAmbientMotionScale: 0.82,
        attackMs: 650,
        releaseMs: 1100,
        preserveRingWaveMotion: !0,
        preserveImpactImpulse: !0,
        impactPreserveWindowMs: 180
      },
      loadReduction: {
        mode: "soft-taper",
        enabled: !0,
        pressureFloor: 0.78,
        fullEffectPressure: 0.96,
        minAudioIntentScale: 0.78,
        minFlushAdmissionScale: 0.78,
        preserveStrongImpacts: !0,
        smoothAfterCrisisDistribution: !0
      },
      quantization: {
        mode: "fallback",
        grid: t,
        customSegmentsPerBar: e ?? 16,
        fallbackPressureFloor: 0.72,
        fallbackFullPressure: 0.94,
        holdLastValidUnderLoad: !0,
        catchUpOnGrid: !0
      },
      preserveStrongImpacts: !0,
      preferDiverseImpacts: !0,
      sourcePresetId: au
    },
    waveStarter: {
      sourcePresetId: au,
      admissionMode: "defer",
      maxDeferralMs: 8,
      staleDropMs: 18,
      preserveStrongAttacks: !0,
      specialPathIsolation: {
        holdGestureLoopWorkletBridge: !0,
        holdGestureLegacyFallback: !0,
        deferredSlot: !0,
        staleFailoverCandidates: !0,
        workletShadowMirroring: !1,
        liveReports: !0
      }
    }
  };
}
function rhe(e = {}) {
  const t = P.useMemo(() => nhe(e.particleQuantizeGrid), [e.particleQuantizeGrid]);
  return (
    P.useEffect(() => {
      Xpe(t.waveStarter);
    }, [t.waveStarter]),
    {
      performanceCrisisPresetId: au,
      setPerformanceCrisisPresetId: L2,
      particleCrisisPresetId: au,
      setParticleCrisisPresetId: L2,
      waveStarterCrisisPresetId: au,
      setWaveStarterCrisisPresetId: L2,
      particleCrisisMode: "preset",
      setParticleCrisisMode: Jpe,
      particleAmbientMotionMode: "preset",
      setParticleAmbientMotionMode: Zpe,
      particleLoadReductionMode: "preset",
      setParticleLoadReductionMode: ehe,
      rootFollowQuantizationMode: "fallback",
      setRootFollowQuantizationMode: X4,
      rootFollowQuantizationGrid: "32",
      setRootFollowQuantizationGrid: Y4,
      rootFollowQuantizationCustomSegments: 32,
      setRootFollowQuantizationCustomSegments: J4,
      rootFollowVoiceEngineMode: FH,
      setRootFollowVoiceEngineMode: the,
      particleQuantizationMode: "fallback",
      setParticleQuantizationMode: X4,
      particleQuantizationGrid: e.particleQuantizeGrid ? String(e.particleQuantizeGrid) : "16",
      setParticleQuantizationGrid: Y4,
      particleQuantizationCustomSegments: e.particleQuantizeGrid ?? 16,
      setParticleQuantizationCustomSegments: J4,
      performanceCrisisRuntimePolicy: t
    }
  );
}
const TH = {
    nominalFrameMs: 1e3 / 60,
    fixedStepMs: 1e3 / 120,
    droppedFrameHintMs: 1e3 / 42,
    hardResetGapMs: 180,
    maxFrameContributionMs: 96,
    maxSubstepsPerFrame: 8,
    maxResidualMs: 1e3 / 120
  };
function ohe() {
  return {
    lastFrameMs: null,
    accumulatorMs: 0,
    lastRawFrameMs: TH.nominalFrameMs,
    droppedFrameHint: !1
  };
}
function ihe(e, t) {
  const n = TH,
    r = e.lastFrameMs,
    a = finiteOr(t, r ?? 0);
  e.lastFrameMs = a;
  const o = n.fixedStepMs / n.nominalFrameMs;
  if (r === null || !Number.isFinite(r))
    return (
      (e.accumulatorMs = 0),
      (e.lastRawFrameMs = n.nominalFrameMs),
      (e.droppedFrameHint = !1),
      {
        steps: [{ nowMs: a, stepMs: n.fixedStepMs, motionScale: o }],
        rawFrameMs: n.nominalFrameMs,
        renderAlpha: 1,
        reset: !0,
        droppedFrameHint: !1,
        spiralGuarded: !1,
        stepMs: n.fixedStepMs,
        motionScale: o
      }
    );
  const i = Math.max(0, a - r),
    s = i >= n.hardResetGapMs,
    l = i >= n.droppedFrameHintMs && !s;
  if (s)
    return (
      (e.accumulatorMs = 0),
      (e.lastRawFrameMs = i),
      (e.droppedFrameHint = !1),
      {
        steps: [{ nowMs: a, stepMs: n.fixedStepMs, motionScale: o }],
        rawFrameMs: i,
        renderAlpha: 1,
        reset: !0,
        droppedFrameHint: !1,
        spiralGuarded: !0,
        stepMs: n.fixedStepMs,
        motionScale: o
      }
    );
  const c = clampNum(i, 0, n.maxFrameContributionMs);
  e.accumulatorMs += c;
  const d = Math.floor(e.accumulatorMs / n.fixedStepMs),
    p = Math.min(d, n.maxSubstepsPerFrame),
    f = d > n.maxSubstepsPerFrame || i > n.maxFrameContributionMs,
    b = [];
  for (let g = 0; g < p; g += 1) {
    const y = a - (p - g - 1) * n.fixedStepMs;
    b.push({ nowMs: y, stepMs: n.fixedStepMs, motionScale: o });
  }
  return (
    (e.accumulatorMs -= p * n.fixedStepMs),
    f && (e.accumulatorMs = Math.min(e.accumulatorMs, n.maxResidualMs)),
    (e.lastRawFrameMs = i),
    (e.droppedFrameHint = l),
    {
      steps: b,
      rawFrameMs: i,
      renderAlpha: clampNum(e.accumulatorMs / n.fixedStepMs, 0, 1),
      reset: !1,
      droppedFrameHint: l,
      spiralGuarded: f,
      stepMs: n.fixedStepMs,
      motionScale: o
    }
  );
}
function she(e, t) {
  const n = e.trafficRef?.current;
  (zy(n, { queueLength: 0, lastStage: t }),
    Fn(n, {
      kind: "stop-cleanup",
      subsystem: "wave-overtone-arp",
      audioNowSec: null,
      detail: { reason: t }
    }));
} /* P9-C2: resetting queue contents is not stopping the runtime. Only Whe/Hhe
   own flush-timer teardown; unchanged/coalesced React values may not rerun effects. */
function _w(e) {
  ((e.quantizeAnchorRef.current = null),
    (e.nexusRefs.current.nextAbsoluteStep = null),
    (e.waveCollisionQueueRef.current = []),
    (e.particleQuantizeSeenRef.current = []),
    (e.waveOvertoneArpQueueRef.current = []),
    she(e, "quantized-traffic-reset"));
}
function lhe(e) {
  return (raw) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const bpm = Math.max(40, Math.min(240, Math.round(value)));
    if (e.refs.nexusParamsRef.current.quantizeBpm === bpm) return;
    _w(e.refs);
    e.setGridTempoBpm(bpm);
  };
}
function che(e) {
  return (t) => {
    (_w(e.refs), e.setQuantizeGrid(t));
  };
}
function uhe(e) {
  return "refs" in e
    ? e.refs
    : {
        quantizeAnchorRef: e.quantizeAnchorRef,
        nexusRefs: e.nexusRefs,
        waveCollisionQueueRef: e.waveCollisionQueueRef,
        particleQuantizeSeenRef: e.particleQuantizeSeenRef,
        particleQuantizeTimerRef: e.particleQuantizeTimerRef,
        waveOvertoneArpQueueRef: e.waveOvertoneArpQueueRef
      };
}
function dhe(e) {
  const t = uhe(e);
  (_w(t), e.onWaveOvertoneArpQueueClear?.("quantize-grid-cycle"), e.setQuantizeGrid((n) => rie(n)));
}
function iM(e) {
  return e.trafficRef?.current;
}
function TT(e, t) {
  e.waveOvertoneArpQueueRef.current = [];
  const n = iM(e);
  (zy(n, { queueLength: 0, lastStage: t }),
    Fn(n, {
      kind: "stop-cleanup",
      subsystem: "wave-overtone-arp",
      audioNowSec: null,
      detail: { reason: t }
    }));
}
function mhe(e) {
  (e.waveOvertoneArpTimerRef.current !== null &&
    (window.clearInterval(e.waveOvertoneArpTimerRef.current),
    (e.waveOvertoneArpTimerRef.current = null)),
    TT(e, "runtime-stop"),
    zy(iM(e), { timerActive: !1, queueLength: 0, lastStage: "runtime-stop" }));
}
function phe(e) {
  const { audioCtx: t, room: n, refs: r, enabled: a } = e,
    o = () => e.getAudioCtx?.() ?? t;
  if (!a) return () => {};
  if (!o() || n !== "RESONANCE") return () => {};
  (r.waveOvertoneArpTimerRef.current !== null &&
    (window.clearInterval(r.waveOvertoneArpTimerRef.current),
    (r.waveOvertoneArpTimerRef.current = null)),
    zy(iM(r), {
      timerActive: !0,
      queueLength: r.waveOvertoneArpQueueRef.current.length,
      lastStage: "runtime-start"
    }));
  const i = window.setInterval(() => {
    if (r.waveOvertoneArpTimerRef.current !== i) return;
    const s = o(),
      l = r.waveOvertoneArpQueueRef.current;
    if (!s || l.length === 0) return;
    const c = Ii(s) + 0.02;
    let d = null,
      p = 0;
    const f = l.length;
    for (let v = 0; v < f; v += 1) {
      const w = l[v];
      w.dueTime > c ? (l[p++] = w) : (d ??= []).push(w);
    }
    if (((l.length = p), !d)) return;
    const b = () =>
        r.waveOvertoneArpTimerRef.current === i && r.waveOvertoneArpQueueRef.current === l,
      g = d.length;
    let y = 0,
      x = 0,
      A = 0,
      M = null;
    for (const v of d) {
      if (!b()) return;
      const w = Ii(s);
      if (w - v.dueTime > 0.09) {
        x += 1;
        continue;
      }
      let R = "admission";
      try {
        const k = e.beginTransientEvent("other", 1, v.amp * 1.8);
        if (!b()) return;
        R = "targets";
        const I = e.getTargets().filter(aw);
        if (!b()) return;
        ((R = "playback"),
          e.playScheduledTone(
            v.freq,
            Math.max(0, v.dueTime - w),
            v.duration,
            v.waveform,
            v.amp,
            v.q,
            v.cutoff,
            I,
            { source: "other", plan: k, prominence: v.prominence, intendedStartTimeSec: v.dueTime }
          )
            ? (y += 1)
            : (x += 1));
      } catch (k) {
        ((x += 1),
          (A += 1),
          (M = `${R}: ${k instanceof Error ? k.message : String(k)}`.substring(0, 300)));
      }
    }
    if (b() && g > 0) {
      const v = iM(r),
        w = v?.waveOvertoneArp;
      (zy(v, {
        timerActive: r.waveOvertoneArpTimerRef.current !== null,
        queueLength: l.length,
        playedTotal: (w?.playedTotal ?? 0) + y,
        failedTotal: (w?.failedTotal ?? 0) + x,
        lastFlushDue: g,
        lastFlushPlayed: y,
        lastFlushFailed: x,
        lastFlushAtAudioSec: c,
        lastStage: x > 0 ? "flush-with-failures" : "flush"
      }),
        Fn(v, {
          kind: "queue-flush",
          subsystem: "wave-overtone-arp",
          audioNowSec: c,
          detail: {
            due: g,
            played: y,
            failed: x,
            callbackFailed: A,
            lastCallbackError: M,
            queueLength: l.length
          }
        }),
        y > 0 &&
          Fn(v, {
            kind: "play-admitted",
            subsystem: "wave-overtone-arp",
            audioNowSec: c,
            detail: { played: y, queueLength: l.length }
          }),
        x > 0 &&
          Fn(v, {
            kind: "play-failed",
            subsystem: "wave-overtone-arp",
            audioNowSec: c,
            detail: { failed: x, callbackFailed: A, lastCallbackError: M, queueLength: l.length }
          }));
    }
  }, 20);
  return (
    (r.waveOvertoneArpTimerRef.current = i),
    () => {
      r.waveOvertoneArpTimerRef.current === i && mhe(r);
    }
  );
}
function hhe({
  nexusRefs: e,
  nexusParamsRef: t,
  trafficRef: n,
  setGridTempoBpm: r,
  setQuantizeGrid: a
}) {
  const o = P.useRef(null),
    i = P.useRef([]),
    s = P.useRef([]),
    l = P.useRef(null),
    c = P.useRef(null),
    d = P.useRef([]),
    p = P.useRef(null),
    f = P.useMemo(
      () => ({
        quantizeAnchorRef: o,
        nexusRefs: e,
        nexusParamsRef: t,
        waveCollisionQueueRef: i,
        particleQuantizeSeenRef: s,
        particleQuantizeRafRef: l,
        particleQuantizeTimerRef: c,
        waveOvertoneArpQueueRef: d,
        trafficRef: n
      }),
      [e, t, n]
    ),
    b = P.useMemo(
      () => ({ waveOvertoneArpQueueRef: d, waveOvertoneArpTimerRef: p, trafficRef: n }),
      [n]
    ),
    g = P.useCallback(() => {
      _w(f);
    }, [f]),
    y = P.useMemo(() => lhe({ refs: f, setGridTempoBpm: r }), [f, r]),
    x = P.useMemo(() => che({ refs: f, setQuantizeGrid: a }), [f, a]),
    A = P.useCallback(
      () => dhe({ refs: f, setQuantizeGrid: a, onWaveOvertoneArpQueueClear: (M) => TT(b, M) }),
      [f, a, b]
    );
  return {
    quantizeAnchorRef: o,
    waveCollisionQueueRef: i,
    particleQuantizeSeenRef: s,
    particleQuantizeRafRef: l,
    particleQuantizeTimerRef: c,
    waveOvertoneArpQueueRef: d,
    waveOvertoneArpTimerRef: p,
    quantizedTrafficQueueRefs: f,
    waveOvertoneArpTrafficRefs: b,
    resetQuantizedTrafficQueues: g,
    setGridTempoBpmWithTrafficReset: y,
    setQuantizeGridMode: x,
    cycleQuantizeGrid: A
  };
}
function LH(e, t) {
  return e === "16"
    ? 16
    : e === "24"
      ? 24
      : e === "27"
        ? 27
        : e === "32"
          ? 32
          : e === "64"
            ? 64
            : Math.round(clampFinite(Number(t ?? 32), 1, 256));
}
function fhe(e) {
  return ((60 / clampFinite(e.bpm, 20, 320)) * 4) / LH(e.grid, e.customSegmentsPerBar);
}
function BH(e, t, n) {
  const r = e ?? {
      mode: "fallback",
      grid: "32",
      customSegmentsPerBar: 32,
      fallbackPressureFloor: 0.72
    },
    a = clampFinite(t, 0, 1),
    o = clampFinite(r.fallbackPressureFloor, 0, 1);
  if (!(r.mode === "strict" || (r.mode === "fallback" && a >= o)) || r.mode === "off")
    return { active: !1, stepSec: null, segmentsPerBar: null, pressure: a };
  const s = LH(r.grid, r.customSegmentsPerBar);
  return {
    active: !0,
    stepSec: fhe({ bpm: n, grid: r.grid, customSegmentsPerBar: r.customSegmentsPerBar }),
    segmentsPerBar: s,
    pressure: a
  };
}
function e3(e, t, n) {
  return Math.floor((e - t) / Math.max(0.001, n));
}
function ghe(e) {
  const t = Number.isFinite(e.liveValue) ? e.liveValue : (e.state.value ?? 220),
    n = BH(e.policy, e.pressureBias, e.bpm);
  if (
    ((e.policy?.mode ?? "fallback") === "fallback" &&
      n.active &&
      n.pressure >= clampFinite(e.policy?.fallbackFullPressure ?? 0.94, 0, 1) &&
      n.segmentsPerBar !== null &&
      ((n.segmentsPerBar = Math.max(1, Math.floor(n.segmentsPerBar / 2))),
      (n.stepSec = ((60 / clampFinite(e.bpm, 20, 320)) * 4) / n.segmentsPerBar)),
    !n.active || !n.stepSec)
  )
    return (
      (e.state.value = t),
      (e.state.lastAcceptedTimeSec = e.nowSec),
      { value: t, decision: n, acceptedLiveValue: !0 }
    );
  const r = e.state.lastAcceptedTimeSec;
  if (e.state.value === null || r === null || !Number.isFinite(r))
    return (
      (e.state.value = t),
      (e.state.lastAcceptedTimeSec = e.nowSec),
      { value: t, decision: n, acceptedLiveValue: !0 }
    );
  const a = e3(e.nowSec, e.anchorSec, n.stepSec),
    o = e3(r, e.anchorSec, n.stepSec);
  return a > o
    ? ((e.state.value = t),
      (e.state.lastAcceptedTimeSec = e.nowSec),
      { value: t, decision: n, acceptedLiveValue: !0 })
    : { value: e.state.value, decision: n, acceptedLiveValue: !1 };
}
function bhe(e) {
  const t = BH(e.policy, e.pressureBias, e.bpm),
    n = Number.isFinite(e.eventTimeSec) ? e.eventTimeSec : e.nowSec;
  if (!t.active || !t.stepSec) {
    const a = Math.max(e.nowSec + 0.004, n + 0.004);
    return { dueTime: a, macroDueTime: a, decision: t };
  }
  const r = e.getAnchoredDueTime(Math.max(e.nowSec, n), t.stepSec, e.anchorSec);
  return { dueTime: r, macroDueTime: r, decision: t };
}
function LT(e) {
  const t = clampFinite(e.audioPressureBias ?? 0, 0, 1),
    n = clampFinite(((e.dueCount ?? 0) - 6) / 14, 0, 1),
    r = clampFinite(((e.retainedCount ?? 0) - 18) / 42, 0, 1) * 0.75,
    a = clampFinite(((e.activeWaveCount ?? 0) - 4) / 12, 0, 1) * 0.72,
    o = clampFinite(((e.activeAgentCount ?? 0) - 18) / 22, 0, 1) * 0.4;
  return Math.max(t, n, r, a, o);
}
function DH(e, t, n) {
  const r = e?.loadReduction;
  if (!r?.enabled || r.mode === "off") return 1;
  const a = clampFinite(r.pressureFloor, 0, 1),
    o = Math.max(a + 0.01, clampFinite(r.fullEffectPressure, a + 0.01, 1.2)),
    i = clampFinite(t, 0, 1),
    s = clampFinite((i - a) / (o - a), 0, 1),
    l = s * s * (3 - 2 * s);
  return (
    1 -
    (1 - clampFinite(n === "flush-admission" ? r.minFlushAdmissionScale : r.minAudioIntentScale, 0.25, 1)) *
      l
  );
}
function yhe(e) {
  const t = DH(e.policy, e.pressureBias, e.surface),
    n = Math.max(1, Math.floor(e.minimum));
  return Math.max(n, Math.round(e.budget * t));
}
function She(e, t) {
  const n = clampFinite(t, 0, 1),
    r = e?.crisisMode ?? "quantization-loosening",
    a = e?.smoothBeforeThin !== !1,
    o = clampFinite(e?.denseFrameMaxIntents ?? 8, 2, 18),
    i = (s) => ({
      ...s,
      maxTotal: yhe({
        budget: s.maxTotal,
        minimum: r === "stability-first" ? 2 : r === "off" ? Math.min(6, s.maxTotal) : 3,
        policy: e,
        pressureBias: n,
        surface: "flush-admission"
      })
    });
  if (r === "off")
    return i({
      mode: r,
      maxTotal: Math.max(7, Math.min(12, o)),
      maxResidents: n >= 0.82 ? 2 : 3,
      deferBaseSec: 0.004,
      deferLaneSec: 0.004,
      subdivision: 1,
      freeBeforeDrop: !0
    });
  if (r === "quantization-liberation")
    return i({
      mode: r,
      maxTotal: n >= 0.88 ? Math.max(5, Math.min(o, 7)) : Math.max(6, Math.min(o, 9)),
      maxResidents: n >= 0.76 ? 1 : 2,
      deferBaseSec: 0.006 + n * 0.006,
      deferLaneSec: 0.004 + n * 0.004,
      subdivision: 1,
      freeBeforeDrop: !0
    });
  if (r === "quantization-pyramid") {
    const s = n >= 0.68 ? (e?.pyramidMaxSubdivision ?? 4) : n >= 0.42 ? 2 : 1;
    return i({
      mode: r,
      maxTotal: n >= 0.9 ? Math.max(5, Math.min(o, 7)) : Math.max(6, Math.min(o, 9)),
      maxResidents: n >= 0.72 ? 1 : 2,
      deferBaseSec: 0.01 + n * 0.01,
      deferLaneSec: 0.006 + n * 0.008,
      subdivision: s === 4 ? 4 : s === 2 ? 2 : 1,
      freeBeforeDrop: !1
    });
  }
  return i(
    r === "stability-first"
      ? {
          mode: r,
          maxTotal: n >= 0.82 ? 4 : n >= 0.58 ? 5 : 6,
          maxResidents: n >= 0.72 ? 1 : 2,
          deferBaseSec: 0.018 + n * 0.018,
          deferLaneSec: 0.012 + n * 0.014,
          subdivision: 1,
          freeBeforeDrop: !1
        }
      : {
          mode: "quantization-loosening",
          maxTotal:
            n >= 0.88
              ? Math.max(5, Math.min(o, 7))
              : n >= 0.58
                ? Math.max(6, Math.min(o, 8))
                : Math.max(6, Math.min(o, 10)),
          maxResidents: n >= 0.72 ? 1 : 2,
          deferBaseSec: a
            ? 0.006 + n * ((e?.maxMicroDelayMs ?? 14) / 1e3) * 0.45
            : 0.016 + n * 0.014,
          deferLaneSec: a ? 0.003 + n * 0.005 : 0.01 + n * 0.012,
          subdivision: 1,
          freeBeforeDrop: !1
        }
  );
}
const xhe = 0.24,
  Mhe = 0.008,
  whe = 0.024,
  Rhe = 0.0025,
  t3 = 0.014,
  Che = 0.004,
  khe = 0.012,
  B2 = 0.018,
  NH = 0.02,
  Phe = 0.06;
function Ihe(e) {
  let t = 2166136261;
  for (let n = 0; n < e.length; n += 1) ((t ^= e.charCodeAt(n)), (t = Math.imul(t, 16777619)));
  return t >>> 0;
}
function Ehe(e) {
  return Ihe(e) / 4294967295;
}
function The(e) {
  if (!Number.isFinite(e.currentTimeSec) || !Number.isFinite(e.previousFlushTimeSec)) return !1;
  const t = Math.max(NH, Number.isFinite(e.minimumGapSec ?? NaN) ? Number(e.minimumGapSec) : Phe);
  return e.currentTimeSec - e.previousFlushTimeSec > t;
}
function Lhe(e) {
  if (!Number.isFinite(e.dueTime) || !Number.isFinite(e.currentTimeSec)) return !0;
  const t = Math.max(0, Number.isFinite(e.maxLatenessSec ?? NaN) ? Number(e.maxLatenessSec) : NH);
  return e.currentTimeSec - e.dueTime > t;
}
function D2(e) {
  const t = Math.max(0.005, Number.isFinite(e.stepSec) ? e.stepSec : 0.125),
    n = e.mode ?? "regular",
    r = clampNum(t * 0.12, 0.004, n === "overflow" ? B2 : t3),
    a =
      n === "catchup"
        ? Math.min(r, khe)
        : n === "overflow"
          ? Math.min(r, B2)
          : Math.min(r, t >= xhe ? B2 : t3),
    o = n === "catchup" ? Che : Rhe;
  if (a <= o) return 0;
  const i = Math.round(e.macroDueTime * 1e3),
    s = Ehe(`${n}:${e.targetKind}:${e.sourceKey}:${i}:${e.salt ?? ""}`);
  return o + s * (a - o);
}
function Bhe(e) {
  return typeof e == "number" && Number.isFinite(e);
}
function OH(e, t) {
  return Number.isFinite(e ?? NaN) ? e : t;
}
function zw(e, t, n) {
  const r = Math.max(0.005, t),
    a = Math.max(0, e - n),
    o = Math.ceil(a / r);
  return n + o * r;
}
function Dhe(e) {
  const t = e.nowSec + Mhe;
  if (e.macroDueTime >= t)
    return {
      dueTime: e.macroDueTime + D2({ ...e, mode: "regular" }),
      macroDueTime: e.macroDueTime,
      catchup: !1
    };
  const n = t - e.macroDueTime;
  if (n <= whe)
    return {
      dueTime: e.nowSec + D2({ ...e, mode: "catchup", salt: Math.round(n * 1e3) }),
      macroDueTime: e.macroDueTime,
      catchup: !0
    };
  const r = zw(t, e.stepSec, e.anchorSec);
  return {
    dueTime: r + D2({ ...e, macroDueTime: r, mode: "regular", salt: "late-next-grid" }),
    macroDueTime: r,
    catchup: !1
  };
}
function _H(e) {
  const t = Bhe(e.eventTimeSec)
      ? Math.min(e.nowSec, Math.max(e.anchorSec, e.eventTimeSec))
      : e.nowSec,
    n = zw(t, e.stepSec, e.anchorSec),
    r = Dhe({
      macroDueTime: n,
      nowSec: e.nowSec,
      stepSec: e.stepSec,
      anchorSec: e.anchorSec,
      sourceKey: e.sourceKey,
      targetKind: e.targetKind
    });
  return { dueTime: r.dueTime, macroDueTime: r.macroDueTime };
}
function zH(e, t) {
  const n = t.sourceKey,
    r = t.macroDueTime ?? t.dueTime;
  if (!n) {
    e.push(t);
    return;
  }
  const a = e.findIndex(
    (s) =>
      s.sourceKey === n &&
      s.targetKind === t.targetKind &&
      Math.abs((s.macroDueTime ?? s.dueTime) - r) < 0.001
  );
  if (a < 0) {
    e.push(t);
    return;
  }
  const o = e[a],
    i = Math.max(o.amp, t.amp);
  e[a] = {
    ...o,
    ...t,
    amp: i,
    waveGain: Math.max(o.waveGain, t.waveGain),
    dueTime: Math.min(o.dueTime, t.dueTime),
    macroDueTime: r
  };
}
function Nhe(e) {
  return Number.isFinite(e ?? NaN)
    ? e
    : typeof performance < "u" && typeof performance.now == "function"
      ? performance.now()
      : Date.now();
}
function Ohe(e) {
  return Number.isFinite(e) ? Math.max(1, e) : 108;
}
function sM(e) {
  const t = Number.isFinite(e.audioNowSec ?? NaN) ? e.audioNowSec : Ii(e.audioCtx),
    n = Nhe(e.wallNowMs),
    r = Ohe(e.bpm),
    a = Math.max(
      0.125,
      Math.min(
        16,
        Number.isFinite(e.quantizeReferenceBars ?? NaN) ? Number(e.quantizeReferenceBars) : 1
      )
    ),
    o = yS(r, e.quantizeGrid, a),
    i = OH(e.currentAnchorSec, t),
    /* LIVE-TEMPO-01: while the Live Room tempo map runs a ramp, the particle grid follows it. Same grid (step = fixed share of a beat,
    counted from the same anchor); the caller gets the latest grid point on the map as anchor and the true distance to the next one
    as step, so its linear due-time maths stays exact for the next step. Without a ramp nothing changes. */
    lt =
      e.liveTempo && typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mapped()
        ? __XenLiveTempo
        : null;
  if (lt) {
    const sb = (o * r) / 60,
      bA = lt.beatAt(i),
      lf = Math.max(0, lt.beatAt(t) - bA) / sb,
      k = Math.floor(lf),
      g0 = lt.timeAt(bA + k * sb),
      g1 = lt.timeAt(bA + (k + 1) * sb),
      st = Math.max(1e-4, g1 - g0),
      ph = Math.max(0, Math.min(1, (t - g0) / st));
    return {
      audioNowSec: t,
      wallNowMs: n,
      bpm: lt.bpmAt(t),
      quantizeGrid: e.quantizeGrid,
      quantizeReferenceBars: a,
      quantizeStepSec: st,
      anchorSec: g0,
      absoluteStepFloat: ph,
      absoluteStepIndex: 0,
      nextStepDueSec: t <= g0 ? g0 : g1,
      phase01: ph,
      source: "live-tempo-map",
      laneId: e.laneId
    };
  }
  const l = Math.max(0, t - i) / Math.max(1e-4, o),
    c = Math.floor(l),
    d = zw(t, o, i),
    p = l - Math.floor(l);
  return {
    audioNowSec: t,
    wallNowMs: n,
    bpm: r,
    quantizeGrid: e.quantizeGrid,
    quantizeReferenceBars: a,
    quantizeStepSec: o,
    anchorSec: i,
    absoluteStepFloat: l,
    absoluteStepIndex: c,
    nextStepDueSec: d,
    phase01: p,
    source: e.audioCtx?.currentTime === t ? "audio-context" : "visual-fallback",
    laneId: e.laneId
  };
}
function n3(e, t) {
  e.current = t.anchorSec;
}
const Lb = "dust_chime",
  r3 = "fm_bell",
  _he = new Set(gS.map((e) => e.value));
function BT(e) {
  if (!e) return { kind: "preset", presetId: Lb, selectionId: Lb };
  if (e.startsWith("resident-elastic-sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(24),
      fallbackPresetId: r3,
      selectionId: e,
      elasticPitchStable: !0
    };
  if (e.startsWith("resident-sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(16),
      fallbackPresetId: r3,
      selectionId: e,
      elasticPitchStable: !1
    };
  if (e.startsWith("sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(7),
      fallbackPresetId: Lb,
      selectionId: e,
      elasticPitchStable: !1
    };
  if (_he.has(e)) return { kind: "preset", presetId: e, selectionId: e };
  const t = LF(e);
  return t?.particlePresetId
    ? { kind: "preset", presetId: t.particlePresetId, selectionId: e }
    : { kind: "preset", presetId: Lb, selectionId: Lb };
}
function jH(e) {
  const t = BT(e);
  return t.kind === "preset" ? t.presetId : t.fallbackPresetId;
}
function GH(e, t) {
  return !e || !Number.isFinite(e) ? t : clampNumLo(e, 24, 6e3);
}
function zhe(e) {
  const t =
      (typeof e.octaveHeld === "number"
        ? e.octaveHeld
        : e.octaveHeld
          ? typeof __XenHoldInterval === "undefined"
            ? 2
            : __XenHoldInterval.factor()
          : 1) /* UI-HOLD-INTERVAL-01: Backspace / right-click hold interval */ *
      (typeof __XenOctaves === "undefined" ? 1 : __XenOctaves.factor(e.sourceLane ?? "wave")),
    n =
      e.openKeyboardPitch && Number.isFinite(e.baseFreq) && e.baseFreq > 0
        ? (e.baseFreq / 2) * t
        : GH((e.baseFreq / 2) * t, 220),
    r = e.isSector ? (e.openKeyboardPitch ? n * 1.5 : clampNumLo(n * 1.5, 24, 6e3)) : n;
  return { rootFreq: n, playbackFreq: r, octaveScalar: t };
}
function NT(e) {
  const t = GH(e.rootFreq, 220),
    n = e.minHz ?? 40,
    r = e.maxHz ?? 2400;
  return {
    rootFreq: t,
    playbackFreq: clampNumLo(
      t * e.ratio * (typeof __XenOctaves === "undefined" ? 1 : __XenOctaves.factor("particle")),
      n,
      r
    ),
    ratio: e.ratio
  };
}
function jhe(e) {
  const t = NT({ rootFreq: e.rootFreq, ratio: e.ratio, minHz: e.minHz, maxHz: e.maxHz });
  return {
    dueTime: e.dueTime,
    freq: t.playbackFreq,
    rootFreq: t.rootFreq,
    amp: e.amp,
    preset: e.preset,
    x: e.x,
    y: e.y,
    waveGain: e.waveGain,
    targetKind: "particle"
  };
}
function Ghe(e) {
  const t = BT(e);
  return t.kind === "sample"
    ? {
        kind: "sample",
        selectionId: t.selectionId,
        sampleId: t.sampleId,
        fallbackPresetId: t.fallbackPresetId,
        synthPresetId: t.fallbackPresetId,
        elasticPitchStable: !!t.elasticPitchStable
      }
    : { kind: "synth", selectionId: t.selectionId, synthPresetId: t.presetId };
} // P4: shutdown is an explicit control command, never a new particle hit.
// Invalidate only particle decode intent; shared context/beat leases stay live.
function __xenRetireParticleTraffic(refs) {
  const state = refs.nexusRefs.current,
    params = refs.nexusParamsRef?.current;
  state.__xenParticlePowerActive = false;
  if (params) {
    if (!Object.hasOwn(params, "__xenParticleSourceRevision"))
      Object.defineProperty(params, "__xenParticleSourceRevision", {
        value: 0,
        writable: true,
        configurable: true
      });
    params.__xenParticleSourceRevision++;
  }
  for (const agent of state.agents ?? []) {
    agent.lastAudioIntentHit = 0;
    agent.lastAudioIntentAudioTimeSec = undefined;
    agent.lastAudioIntentGain = 0;
    agent.lastAudioIntentX = agent.x;
    agent.lastAudioIntentY = agent.y;
  }
  Hhe(refs);
}
function HH(e) {
  const t = e.lastAudioIntentHit ?? e.lastHit ?? 0;
  return Number.isFinite(t) ? t : 0;
}
function a3(e) {
  return (e.nexusRefs.current.agents ?? []).map((t) => HH(t));
}
function Hhe(e) {
  (Uce(e, "quantized-collision-runtime-stop-raf"),
    rM(e, "quantized-collision-runtime-stop-interval"),
    (e.waveCollisionQueueRef.current = []),
    (e.particleQuantizeSeenRef.current = []));
}
function Vhe(e, t, n) {
  return LT({ audioPressureBias: n, dueCount: e, retainedCount: t });
}
function Whe(e) {
  const { audioCtx: t, room: n, refs: r } = e;
  if (!t || n !== "RESONANCE") return () => {};
  const a = () => Hhe(r);
  if (e.nexusActive === false) {
    a();
    return a;
  }
  if (!__xenLiveGridParams(r.nexusParamsRef.current).quantizeOn) return (a(), a);
  ((r.waveCollisionQueueRef.current = []), (r.particleQuantizeSeenRef.current = a3(r)));
  const o = () => {
    if (r.nexusRefs.current.__xenParticlePowerActive === false) {
      a();
      return;
    }
    const s = __xenLiveGridParams(r.nexusParamsRef.current),
      l = doe(s.agentEnabled, s.particleMute);
    if (!s.quantizeOn) {
      E2(r, o, {
        stage: "loop-continue-disabled",
        quantizeGrid: e.quantizeGrid,
        gridTempoBpm: e.gridTempoBpm
      });
      return;
    }
    const c = r.nexusRefs.current.agents ?? [];
    r.particleQuantizeSeenRef.current.length !== c.length &&
      (r.particleQuantizeSeenRef.current = a3(r));
    const d = sM({
      audioCtx: t,
      bpm: e.gridTempoBpm,
      quantizeGrid: e.quantizeGrid,
      quantizeReferenceBars: e.quantizeReferenceBars,
      currentAnchorSec: r.quantizeAnchorRef.current,
      liveTempo: !0
    });
    n3(r.quantizeAnchorRef, d);
    const p = d.audioNowSec,
      f = d.quantizeStepSec,
      b = d.anchorSec,
      g = e.freqFromY(r.nexusRefs.current.cursorY),
      y = e.getParticlePolicy?.(),
      x = LT({
        audioPressureBias: e.getAudioPressureBias?.() ?? 0,
        retainedCount: r.waveCollisionQueueRef.current.length,
        activeAgentCount: c.length
      });
    for (let A = 0; A < c.length; A += 1) {
      const M = HH(c[A]),
        v = r.particleQuantizeSeenRef.current[A] ?? 0;
      if (
        !Number.isFinite(M) ||
        M <= v ||
        ((r.particleQuantizeSeenRef.current[A] = M), !(l[A] ?? !0))
      )
        continue;
      const w = e.clamp(c[A].lastAudioIntentGain ?? c[A].lastHitGain ?? 1, 0, 1),
        k = s.particleVolume * (s.agentVolumes[A] ?? 1) * Math.pow(w, 2.2),
        E = jH(s.particlePreset) === "crystal_bowl" ? Math.min(k, 0.24) : k,
        F = `particle:${A}`,
        L = Number.isFinite(c[A].lastAudioIntentAudioTimeSec ?? NaN)
          ? Number(c[A].lastAudioIntentAudioTimeSec)
          : Number.isFinite(c[A].lastHitAudioTimeSec ?? NaN)
            ? Number(c[A].lastHitAudioTimeSec)
            : p - Math.max(0, (performance.now() - M) / 1e3),
        B = bhe({
          policy: y?.quantization,
          pressureBias: x,
          nowSec: p,
          eventTimeSec: L,
          bpm: e.gridTempoBpm,
          anchorSec: b,
          getAnchoredDueTime: zw
        }),
        O = B.decision.active
          ? { dueTime: B.dueTime, macroDueTime: B.macroDueTime }
          : _H({
              nowSec: p,
              stepSec: f,
              anchorSec: b,
              sourceKey: F,
              targetKind: "particle",
              eventTimeSec: L
            });
      zH(r.waveCollisionQueueRef.current, {
        agentIndex: A,
        ...jhe({
          dueTime: O.dueTime,
          rootFreq: g,
          ratio: c[A].ratio,
          amp: E,
          preset: s.particlePreset,
          x: c[A].lastAudioIntentX ?? c[A].lastHitX ?? c[A].x,
          y: c[A].lastAudioIntentY ?? c[A].lastHitY ?? c[A].y,
          waveGain: w,
          minHz: 40,
          maxHz: 2400
        }),
        sourceKey: F,
        macroDueTime: O.macroDueTime
      });
    }
    E2(r, o, {
      stage: "loop-continue",
      quantizeGrid: e.quantizeGrid,
      gridTempoBpm: e.gridTempoBpm
    });
  };
  E2(r, o, { stage: "loop-start", quantizeGrid: e.quantizeGrid, gridTempoBpm: e.gridTempoBpm });
  let i = Ii(t);
  return (
    Kce(
      r,
      () => {
        if (r.nexusRefs.current.__xenParticlePowerActive === false) {
          a();
          return;
        }
        if (!__xenLiveGridParams(r.nexusParamsRef.current).quantizeOn) {
          r.waveCollisionQueueRef.current.length = 0;
          return;
        }
        const s = Ii(t),
          l = The({ currentTimeSec: s, previousFlushTimeSec: i });
        i = s;
        const c = s + 0.02,
          d = sM({
            audioCtx: t,
            bpm: e.gridTempoBpm,
            quantizeGrid: e.quantizeGrid,
            quantizeReferenceBars: e.quantizeReferenceBars,
            currentAnchorSec: r.quantizeAnchorRef.current,
            liveTempo: !0
          });
        n3(r.quantizeAnchorRef, d);
        const p = r.waveCollisionQueueRef.current,
          f = [];
        let b = 0;
        for (let v = 0; v < p.length; v += 1) {
          const w = p[v];
          if (w.dueTime <= c) {
            if (l && Lhe({ dueTime: w.dueTime, currentTimeSec: s })) {
              (ea(
                w.targetKind === "resident" ? "resident-synth-tone" : "particle-synth-tone",
                "voice-rejected",
                1
              ),
                fr("safe-envelope-stale-dropped", 1));
              continue;
            }
            f.push(w);
          } else ((p[b] = w), (b += 1));
        }
        if (f.length === 0) {
          b !== p.length && (p.length = b);
          return;
        }
        ((p.length = b), f.sort((v, w) => w.amp - v.amp));
        const g = e.getParticlePolicy?.(),
          y = Vhe(f.length, b, e.getAudioPressureBias?.() ?? 0),
          x = She(g, y);
        (x.maxTotal <= 4
          ? fr("flush-reduced-to-4", 1)
          : x.maxTotal <= 5 && fr("flush-reduced-to-5", 1),
          x.maxResidents <= 1 && fr("resident-reduced-to-1", 1));
        let A = 0,
          M = 0;
        for (const v of f) {
          if (moe(v.targetKind, r.nexusParamsRef.current.particleMute)) continue;
          const w = v.targetKind === "resident" && M >= x.maxResidents,
            R = A >= x.maxTotal;
          if (w || R) continue;
          const k =
            r.nexusParamsRef.current.echoOn && r.nexusRefs.current.delayNode
              ? r.nexusRefs.current.delayNode
              : void 0;
          (e.playNexusAgentTone(
            v.freq,
            v.amp,
            k,
            v.dueTime,
            v.preset,
            v.targetKind === "resident" ? void 0 : { x: v.x, y: v.y },
            v.targetKind,
            v.rootFreq,
            { agentIndex: v.agentIndex }
          ),
            (A += 1),
            v.targetKind === "resident" && (M += 1));
        }
      },
      20,
      { quantizeGrid: e.quantizeGrid, gridTempoBpm: e.gridTempoBpm }
    ),
    a
  );
}
function Qhe() {
  return typeof indexedDB < "u";
}
function NS(e) {
  return globalThis.__XenIDB.open(e.dbName, e.version ?? 1, {
    idb: Qhe() ? indexedDB : null,
    onUpgrade: (db) => {
      e.upgrade?.(db);
      if (!db.objectStoreNames.contains(e.storeName))
        db.createObjectStore(e.storeName, { keyPath: e.keyPath ?? "id" });
    },
    unavailableMessage: "IndexedDB not available",
    openErrorMessage: e.openErrorMessage ?? "Failed to open IndexedDB",
    blockedMessage: "Persistent storage is blocked by another open version.",
    blockedErrorName: "BlockedError"
  });
}
/* Request success precedes durable commit. Own the connection through the
   transaction's final event, including a late abort after request success. */
async function __xenIDBTransaction(schema, mode, operation, message) {
  const db = await NS(schema);
  return new Promise((resolve, reject) => {
    let tx,
      request,
      result,
      requestError,
      settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      db.close();
      if (error) reject(error);
      else resolve(result);
    };
    try {
      tx = db.transaction(schema.storeName, mode);
      tx.oncomplete = () => finish(requestError);
      tx.onabort = () => {
        const error =
          tx.error ??
          requestError ??
          new DOMException(message ?? "IndexedDB transaction aborted", "AbortError");
        finish(error);
      };
      tx.onerror = () => {
        requestError = tx.error ?? request?.error ?? requestError;
      };
      request = operation(tx.objectStore(schema.storeName));
      // P3.8: batch plans enqueue multiple put/delete requests and return no
      // single request. Their outcome is the transaction's oncomplete/onabort.
      if (request) {
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => {
          requestError = request.error ?? new Error(message ?? "IndexedDB request failed");
        };
      }
    } catch (error) {
      try {
        tx?.abort();
      } catch {}
      finish(error);
    }
  });
}
async function em(e, t) {
  return (await __xenIDBTransaction(e, "readonly", (store) => store.getAll(), t)) ?? [];
}
async function Uhe(e, t, n) {
  return (await __xenIDBTransaction(e, "readonly", (store) => store.get(t), n)) ?? null;
}
async function bg(e, t, n) {
  await __xenIDBTransaction(e, "readwrite", (store) => store.put(t), n);
}
async function OS(e, t, n) {
  await __xenIDBTransaction(e, "readwrite", (store) => store.delete(t), n);
}
/* DRUM-LANE-EQ-01: one versioned, neutral-by-default lane EQ contract.
 * Lane settings live in canonical Drum Config and Sample Slots; no second DB.
 * All implementations use low shelf 160 Hz, peak 1 kHz Q=1, high shelf 5 kHz,
 * gain ±12 dB. Zero/disabled is a true bypass. */
/* DRUM-LANE-EQ-03 · one canonical lane state. Historical v1 stays acoustically
 * bit-compatible until a lane is explicitly edited as a static paint EQ.
 * The v2 graph is the same 360-sample MWCM curve and original XenSonar
 * raster-band planner; there is NO A/B curve or morph state per lane. */
