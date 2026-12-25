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
// TS-MOD-34: when a particle sounds, and how many at once -> src/ts/runtime/particleTraffic.ts
const {
  FIELD_STEP_MOTION,
  createFieldClock,
  advanceFieldClock,
  trafficPressure,
  flushLimits,
  selectAudibleHits,
  gridStepSeconds: yS,
  readGridClock,
  hitDueTime,
  queueHit,
  flushWasInterrupted,
  hitIsStale
} = __XenTs_particleTraffic;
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
  /* The grid follows a running tempo glide (LIVE-TEMPO-01); its latest point becomes the new anchor. */
  const readGrid = () => {
    const grid = readGridClock({
      nowSec: Ii(t),
      bpm: e.gridTempoBpm,
      grid: e.quantizeGrid,
      bars: e.quantizeReferenceBars,
      anchorSec: r.quantizeAnchorRef.current,
      tempoMap: typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mapped() ? __XenLiveTempo : null
    });
    r.quantizeAnchorRef.current = grid.anchorSec;
    return grid;
  };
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
    const d = readGrid(),
      p = d.audioNowSec,
      f = d.quantizeStepSec,
      b = d.anchorSec,
      g = e.freqFromY(r.nexusRefs.current.cursorY),
      x = trafficPressure({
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
        O = hitDueTime({
          nowSec: p,
          stepSec: f,
          anchorSec: b,
          sourceKey: F,
          targetKind: "particle",
          eventTimeSec: L,
          pressure: x
        });
      queueHit(r.waveCollisionQueueRef.current, {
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
          l = flushWasInterrupted(s, i);
        i = s;
        const c = s + 0.02;
        readGrid();
        const p = r.waveCollisionQueueRef.current,
          f = [];
        let b = 0;
        for (let v = 0; v < p.length; v += 1) {
          const w = p[v];
          if (w.dueTime <= c) {
            if (l && hitIsStale(w.dueTime, s)) {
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
        const x = flushLimits(
          trafficPressure({
            dueCount: f.length,
            retainedCount: b,
            audioPressureBias: e.getAudioPressureBias?.() ?? 0
          })
        );
        (x.maxTotal <= 5 && fr("flush-reduced-to-5", 1),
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
