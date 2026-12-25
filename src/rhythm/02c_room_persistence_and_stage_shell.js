/**
 * Active room persistence, room scroll restoration, and Main Room stage shell layout components.
 * Sequential slice of js-010-main-bundle split from 02b_room_shell_and_playfield_handlers.js.
 */
/* LIVEZONE-02: setRoom asks the shell's leave guard first (e.g. a running recording
   before the live zone is switched off). Functional updates bypass the guard. */
const __XEN_ACTIVE_ROOM_KEY = "xensonar.ui.active-room.v1",
  __XEN_ROOM_SCROLL_KEY = "xensonar.ui.room-scroll.v1",
  __XEN_PERSISTABLE_ROOMS = new Set([
    "RESONANCE",
    "L3LAB",
    "MULTITRACK",
    "PSYLAB",
    "TOPOLOGY",
    "COMMONS",
    "XENPOLAR"
  ]);
if (typeof history < "u" && "scrollRestoration" in history) {
  try {
    history.scrollRestoration = "manual";
  } catch {}
}
function __xenReadSavedRoom() {
  try {
    const v = window.localStorage.getItem(__XEN_ACTIVE_ROOM_KEY);
    return v && __XEN_PERSISTABLE_ROOMS.has(v) ? v : "RESONANCE";
  } catch {
    return "RESONANCE";
  }
}
function __xenReadRoomScrollMap() {
  try {
    const raw = window.localStorage.getItem(__XEN_ROOM_SCROLL_KEY),
      obj = raw ? JSON.parse(raw) : null;
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}
function __xenSaveRoomScroll(rm, y) {
  if (!rm || !__XEN_PERSISTABLE_ROOMS.has(rm)) return;
  try {
    const map = __xenReadRoomScrollMap();
    map[rm] = Math.max(0, Math.round(Number(y) || 0));
    window.localStorage.setItem(__XEN_ROOM_SCROLL_KEY, JSON.stringify(map));
  } catch {}
}
function Yde() {
  /* ROOM-BOOT-01: the Song session (drums, tempo, sources) is restored by the Live Room. Boot there, then hop to the remembered room once it is restored: otherwise the Forge / Melodic Loop showed the default beat and edits made before visiting the Live Room were dropped. */ const bootHopRef =
    P.useRef(void 0);
  if (bootHopRef.current === void 0) {
    const saved = __xenReadSavedRoom();
    bootHopRef.current = saved !== "RESONANCE" ? saved : null;
  }
  const [e, rawSetRoom] = P.useState("RESONANCE"),
    leaveGuard = P.useRef(null),
    roomRef = P.useRef(e),
    restoringRef = P.useRef(!1),
    t = P.useCallback((next) => {
      if (typeof next !== "function" && leaveGuard.current && leaveGuard.current(next) === false)
        return;
      bootHopRef.current = null;
      if (typeof window < "u" && !restoringRef.current)
        __xenSaveRoomScroll(roomRef.current, window.scrollY || 0);
      rawSetRoom(next);
    }, []),
    [n, r] = P.useState(null),
    a = Xde(),
    o = sue(e);
  roomRef.current = e;
  P.useEffect(() => {
    const target = bootHopRef.current;
    if (!target || typeof window > "u") return;
    let raf = 0,
      dead = !1,
      frames = 0;
    const t0 = performance.now(),
      tick = () => {
        if (dead || bootHopRef.current !== target) return;
        if (typeof __XenMainRoomSessionBridge > "u" || __XenMainRoomSessionBridge.bootDone?.())
          frames++;
        if (frames >= 3 || performance.now() - t0 > 5e3) {
          bootHopRef.current = null;
          rawSetRoom(target);
          return;
        }
        raf = requestAnimationFrame(tick);
      };
    raf = requestAnimationFrame(tick);
    return () => {
      dead = !0;
      cancelAnimationFrame(raf);
    };
  }, []);
  P.useEffect(() => {
    if (typeof window > "u") return;
    try {
      if (__XEN_PERSISTABLE_ROOMS.has(e) && !bootHopRef.current)
        window.localStorage.setItem(__XEN_ACTIVE_ROOM_KEY, e);
    } catch {}
    if (a.spectralForgeEntryScrollIntent) return;
    const map = __xenReadRoomScrollMap(),
      savedY = Number(map[e]),
      targetY = Number.isFinite(savedY) && savedY > 0 ? Math.round(savedY) : 0;
    if (targetY <= 0) {
      restoringRef.current = !1;
      window.scrollTo(0, 0);
      return;
    }
    restoringRef.current = !0;
    let cancelled = !1,
      rafId = 0;
    const start = performance.now(),
      stop = () => {
        cancelled = !0;
        restoringRef.current = !1;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener("wheel", stop);
        window.removeEventListener("touchstart", stop);
        window.removeEventListener("pointerdown", stop);
        window.removeEventListener("keydown", stop);
      };
    window.addEventListener("wheel", stop, { passive: !0 });
    window.addEventListener("touchstart", stop, { passive: !0 });
    window.addEventListener("pointerdown", stop, { passive: !0 });
    window.addEventListener("keydown", stop, { passive: !0 });
    const attempt = () => {
      if (cancelled) return;
      const maxScroll = Math.max(
        0,
        (document.documentElement.scrollHeight || 0) - window.innerHeight
      );
      if (maxScroll >= targetY - 12) {
        window.scrollTo(0, targetY);
        stop();
        return;
      }
      if (performance.now() - start > 1400) {
        if (maxScroll > 0) window.scrollTo(0, Math.min(targetY, maxScroll));
        stop();
        return;
      }
      rafId = requestAnimationFrame(attempt);
    };
    rafId = requestAnimationFrame(attempt);
    return stop;
  }, [e]);
  P.useEffect(() => {
    if (typeof window > "u") return;
    let timer = 0;
    const flush = () => {
        if (restoringRef.current) return;
        __xenSaveRoomScroll(roomRef.current, window.scrollY || 0);
      },
      onScroll = () => {
        if (restoringRef.current) return;
        if (timer) return;
        timer = window.setTimeout(() => {
          timer = 0;
          flush();
        }, 160);
      };
    window.addEventListener("scroll", onScroll, { passive: !0 });
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
    };
  }, []);
  return {
    room: e,
    setRoom: t,
    roomLeaveGuardRef: leaveGuard,
    familyRequestedActive: n,
    setFamilyRequestedActive: r,
    spectralForgeEntryUploadState: a,
    xenpolarShortcutActive: o
  };
}
function Jde({ chrome: e, auxPanels: t, soundPaletteActions: n, corePanels: r }) {
  return { chrome: e, auxPanels: t, soundPaletteActions: n, resonancePanels: r };
}
function Zde({ presetMenus: e, waveControls: n, overtoneControls: r }) {
  return { ...e, ...n, ...r };
}
function eme({ activity: e, canvas: t, audioReadiness: n, gridCursor: r, installationGate: a }) {
  return { ...e, ...t, ...n, ...r, ...a };
}
function tme({
  resonanceFxUiState: e,
  sharedFormatters: t,
  schwarmMaterialOptions: n,
  liveMastering: r
}) {
  return {
    collectiveMemory: {
      collectiveMemoryEnabled: e.collectiveMemoryEnabled,
      setCollectiveMemoryEnabled: e.setCollectiveMemoryEnabled,
      collectiveMemoryWindow: e.collectiveMemoryWindow,
      setCollectiveMemoryWindow: e.setCollectiveMemoryWindow,
      collectiveMemoryUi: e.collectiveMemoryUi,
      updateCollectiveMemoryUi: e.updateCollectiveMemoryUi,
      collectiveMemoryMonitor: e.collectiveMemoryMonitor
    },
    sharedFormatters: t,
    psychedelicSpiral: {
      psychedelicSpiralEnabled: e.psychedelicSpiralEnabled,
      setPsychedelicSpiralEnabled: e.setPsychedelicSpiralEnabled,
      psychedelicSpiralUi: e.psychedelicSpiralUi,
      setPsychedelicSpiralUi: e.setPsychedelicSpiralUi,
      psychedelicSpiralFollow: e.psychedelicSpiralFollow,
      setPsychedelicSpiralFollow: e.setPsychedelicSpiralFollow,
      updatePsychedelicSpiralSource: e.updatePsychedelicSpiralSource,
      psychedelicSpiralMonitor: e.psychedelicSpiralMonitor
    },
    enterHoldPsyFx: {
      enterHoldPsyFxEnabled: e.enterHoldPsyFxEnabled,
      setEnterHoldPsyFxEnabled: e.setEnterHoldPsyFxEnabled,
      enterHoldPsyFxUi: e.enterHoldPsyFxUi,
      setEnterHoldPsyFxUi: e.setEnterHoldPsyFxUi
    },
    schwarm: {
      schwarmEnabled: e.schwarmEnabled,
      setSchwarmEnabled: e.setSchwarmEnabled,
      schwarmUi: e.schwarmUi,
      setSchwarmUi: e.setSchwarmUi,
      schwarmMaterialOptions: n,
      updateSchwarmSource: e.updateSchwarmSource,
      schwarmMonitor: e.schwarmMonitor
    },
    runtimeMonitors: {
      controlPerfMonitor: e.controlPerfMonitor,
      transientRuntimeMonitor: e.transientRuntimeMonitor
    },
    liveMastering: r
  };
}
function nme(e) {
  return "resonanceFxUiState" in e ? tme(e) : e;
}
function rme(e) {
  const {
    collectiveMemory: t,
    sharedFormatters: n,
    psychedelicSpiral: r,
    enterHoldPsyFx: a,
    schwarm: o,
    runtimeMonitors: i,
    liveMastering: s
  } = nme(e);
  return { ...t, ...n, ...r, ...a, ...o, ...i, ...s };
}
function ame(e) {
  return "source" in e && "session" in e && "exportActions" in e && "timeline" in e;
}
function ime(e) {
  if (!e || typeof e !== "object") return e;
  if (ame(e)) {
    const { source: t, session: n, exportActions: r, timeline: a, ...rest } = e;
    return { ...rest, ...t, ...n, ...r, ...a };
  }
  return { ...e };
}
function sme(e) {
  return "resonanceFxUiState" in e || "collectiveMemory" in e;
}
function lme(e) {
  return sme(e) ? rme(e) : e;
}
function cme(e) {
  return {
    parallelEffects: lme(e.parallelEffects),
    grooveBass: e.grooveBass,
    recordingTake: ime(e.recordingTake),
    burstDiagnostics: e.burstDiagnostics
  };
}
function ume(e) {
  const t = cme(e),
    { nParamsUI: n, updateNParams: r, ...a } = t.grooveBass;
  return { ...t.parallelEffects, ...a, ...t.recordingTake, ...t.burstDiagnostics };
}
function dme({ stage: e, resonanceControl: t, particleSystem: n, soundPalette: r }) {
  return { ...e, ...t, ...n, ...r };
}
function mme() {
  return {
    dronePresets: dg,
    waveTimbreGradientPresets: uj,
    waveVolumeGradientPresets: dj,
    waveOvertoneModes: Vue,
    waveOvertoneArpRates: que,
    waveOvertoneArpPatterns: Wue,
    droneJiOvertones: oc,
    waveOvertoneMixPresets: mH,
    waveDecayPresets: mj
  };
}
function pme(e) {
  return { setSelectedWaveOvertonePreset: (t) => e.setSelectedWaveOvertonePreset(t) };
}
function hme({ corePanelSource: e, soundPaletteActions: t, auxPanelArgs: n }) {
  const r = dme(e),
    a = mme(),
    o = pme(t);
  return { ...r, ...a, ...o, ...n };
}
function fme({ chrome: e, resonancePanels: t, auxPanels: n, soundPaletteActions: r }) {
  const a = ume(n),
    o = hme({ corePanelSource: t, soundPaletteActions: r, auxPanelArgs: a });
  return Eue({ chrome: e, resonancePanels: o });
}
function gme({
  chrome: e,
  auxPanels: t,
  soundPaletteActions: n,
  stage: r,
  soundPalette: a,
  corePanels: o
}) {
  const i = eme(r),
    s = Zde(a),
    l = Jde({
      chrome: e,
      auxPanels: t,
      soundPaletteActions: n,
      corePanels: {
        stage: i,
        resonanceControl: o.resonanceControl,
        particleSystem: o.particleSystem,
        soundPalette: s
      }
    });
  return fme(l);
}
function bme({ contracts: e, topology: t, installation: n, viewport: r }) {
  return {
    room3Topology: e.room3Topology,
    room3RuntimeEntry: e.room3RuntimeEntry,
    topologyScene: { ...t.handoffScene, ...t.runtimeScene },
    installationScene: { ...n.deviceScene, ...n.residentScene },
    viewportScene: { ...r.xenpolarScene, ...r.gameArenaScene, ...r.spectralForgeEntryScene }
  };
}
function yme(e) {
  return {
    externalAudioUploadFile: e.spectralForgeExternalAudioFile,
    externalAudioUploadOrigin: e.spectralForgeExternalAudioOrigin,
    entryScrollIntent: e.spectralForgeEntryScrollIntent,
    onExternalAudioUploadConsumed: () => {
      (e.setSpectralForgeExternalAudioFile(null), e.setSpectralForgeExternalAudioOrigin(null));
    },
    onEntryScrollIntentConsumed: (t) => {
      e.setSpectralForgeEntryScrollIntent((n) => (n?.token === t ? null : n));
    }
  };
}
function Sme({ contracts: e, topology: t, installation: n, viewport: r }) {
  return bme({
    contracts: e,
    topology: t,
    installation: n,
    viewport: {
      xenpolarScene: r.xenpolarScene,
      gameArenaScene: r.gameArenaScene,
      spectralForgeEntryScene: yme(r.spectralForgeEntryUploadState)
    }
  });
}
function vme(e) {
  return e === "root-follow"
    ? "Root-Follow-Loop"
    : e === "particle-classic"
      ? "Particle Mute Pattern"
      : e === "keyboard-extension"
        ? "Keyboard Extension"
        : "Material Track";
}
function Ame({
  nParamsUI: e,
  cursorHudHz: t,
  materialLoopName: n,
  rootFollowLoopName: r,
  onOpenMaterialLoopManager: a,
  onOpenRootFollowLoopManager: o,
  onOpenDrumPatternManager: i,
  onOpenBassPatternManager: s,
  resonanceActionBadges: l,
  driveActive: c,
  formatHzCompact: d,
  onToggleEcho: __onToggleEcho
}) {
  return {
    cursorHudHz: t,
    hotkeyModeLabel: vme(e.resonanceHotkeyMode),
    materialLoopName: n,
    rootFollowLoopName: r,
    onOpenMaterialLoopManager: a,
    onOpenRootFollowLoopManager: o,
    onOpenDrumPatternManager: i,
    onOpenBassPatternManager: s,
    materialLoopActive: e.materialLoopActive,
    rootFollowLoopActive: e.rootFollowLoopActive,
    materialLoopHotkeysActive: e.resonanceHotkeyMode === "material",
    rootFollowLoopHotkeysActive: e.resonanceHotkeyMode === "root-follow",
    octaveActive: l.octave,
    sustainActive: l.sustain,
    swellActive: l.swell,
    dampActive: l.damp,
    expressionMode: l.expressionMode,
    echoActive: e.echoOn,
    /* STRIP-ACTIVE-01: Drums / Bass / Fretboard on → green like Material and Root Follow */ drumActive:
      e.drumActive === true,
    bassActive: e.bassActive === true,
    gridActive: e.gridOn === true && !(typeof __xenGridMuted === "function" && __xenGridMuted(e)),
    onToggleEcho: __onToggleEcho,
    driveActive: c,
    formatHzCompact: d
  };
}
function xme({ addLogoMarker: e, ...t }) {
  return {
    ...t,
    onLogoClick: () => {
      t.recordingActive && e();
    }
  };
}
function Mme({ addSideMarker: e, ...t }) {
  return { ...t, addSideMarker: e };
}
function wme({ exportedDrumConfigs: e, nParamsUI: t }) {
  return {
    exportedDrumConfigs: e,
    drumConfigMode: t.drumConfigMode,
    drumPattern: t.drumPattern,
    drumConfigId: t.drumConfigId,
    bassPattern: t.bassPattern,
    bassPatternMode: t.bassPatternMode,
    bassClipId: t.bassClipId
  };
}
function Rme({
  audioTapMonitor: e,
  audioBurstRecorder: t,
  audioPairTherapistStatus: n,
  rootFollowHealth: r,
  activeStressScenarioId: a,
  onChangeStressScenarioId: o,
  workspacePackageActivationReport: i,
  audioBurstRuntime: s,
  exportContext: l,
  rootFollowRecoveryActions: c
}) {
  return {
    audioTapMonitor: e,
    audioBurstRecorder: t,
    audioPairTherapistStatus: n,
    rootFollowHealth: r,
    activeStressScenarioId: a,
    onChangeStressScenarioId: o,
    workspacePackageActivationReport: i,
    onStartAudioBurstRecorder: s.start,
    onStopAudioBurstRecorder: s.stop,
    onClearAudioBurstRecorder: s.clear,
    onExportAudioBurstRecorder: () => s.exportLog(l),
    ...c
  };
}
function vH(e, t) {
  const n = clampUnit(
      e.coherence * 0.7 + (1 - e.ballToNearestNodeNormDist) * 0.15 + e.layoutSpread * 0.15
    ),
    r = clampUnit(e.constellationFlux * 0.7 + e.myceliumBallSpeed * 0.3),
    a = clampUnit((1 - e.layoutSpread) * 0.45 + e.coherence * 0.35 + e.constellationBrightness * 0.2),
    o = clampUnit(e.maxEnergy * 0.55 + e.nearestNodeEnergy * 0.25 + e.tension * 0.2),
    i = clampUnit(e.constellationTension * 0.5 + e.tensionField * 0.35 + e.rawReality * 0.15),
    s = clampUnit(
      e.myceliumBallSpeed * 0.55 +
        Math.abs(e.constellationCentroidX - 0.5) * 0.25 +
        Math.abs(e.constellationCentroidY - 0.5) * 0.2
    ),
    l = clampUnit(
      e.coherence * 0.4 +
        (1 - e.ballToNearestNodeNormDist) * 0.35 +
        (1 - e.constellationFlux) * 0.25
    );
  return {
    time: t,
    descriptors: {
      cohesion: n,
      turbulence: r,
      crystallization: a,
      pressure: o,
      fracture: i,
      orbitality: s,
      recurrence: l
    },
    spectralCentroidHz: e.dominantFreq
  };
}
function Cme(e) {
  return "previewSource" in e;
}
function kme(e) {
  return {
    myceliumSnapshot: e.myceliumSnapshotRef.current,
    currentTimeSec: e.audioCtx?.currentTime ?? 0,
    nextAbsoluteStep: e.nexusRefs.current.nextAbsoluteStep ?? 0,
    rhythmForgeSeed: e.rhythmForgeSeedRef.current
  };
}
function Pme({ myceliumSnapshot: e, currentTimeSec: t, nextAbsoluteStep: n, rhythmForgeSeed: r }) {
  const a = vH(e, t);
  return {
    seed: r,
    barIndex: Math.max(0, Math.floor((n ?? 0) / 16)),
    descriptors: { ...a.descriptors }
  };
}
function Ime(e) {
  const t = Cme(e) ? kme(e.previewSource) : e.preview,
    { preview: n, previewSource: r, ...a } = { ...e, preview: t };
  return { ...a, drumPatterns: sw, drumKits: Ny, bassPatterns: fF, bassPreviewContext: Pme(t) };
}
function Eme({ selection: e, presetCatalogSource: t, agentActions: n }) {
  return { ...e, ...t, particleGradientPresets: MP, agentKeys: ej, particleVolumeMax: hF, ...n };
}
function Fme(e) {
  const { updateNParams: t, commitResonanceCursorY: n, nexusRefs: r, ...a } = e;
  return a;
}
function Tme({ state: e, gridAndTuning: t, trafficRefs: n, toneActions: r, myzelInstallation: a }) {
  return { ...e, ...t, ...n, ...r, ...a };
}
const Rf = {
    open: Jr(
      {
        ...ou.grainy,
        preset: "custom",
        powerMode: "rich",
        windowMs: 46,
        stepMs: 18,
        leadMs: 76,
        startLeadMs: 26,
        microDensity: 1.42,
        sourceSpread: 1.14,
        jitter: 0.46,
        maxGrainsPerWindow: 58
      },
      "grainy"
    ),
    balanced: Jr(
      {
        ...ou.flowing,
        preset: "custom",
        powerMode: "balanced",
        leadMs: 108,
        startLeadMs: 34,
        stepMs: 34,
        maxGrainsPerWindow: 18
      },
      "flowing"
    ),
    pressureSafe: Jr(
      {
        ...ou.flowing,
        preset: "custom",
        powerMode: "safe",
        windowMs: 72,
        stepMs: 34,
        leadMs: 92,
        startLeadMs: 34,
        microDensity: 0.84,
        sourceSpread: 0.82,
        jitter: 0.16,
        maxGrainsPerWindow: 22
      },
      "flowing"
    ),
    studioDensity: Jr(
      {
        ...ou.grainy,
        preset: "custom",
        powerMode: "rich",
        windowMs: 44,
        stepMs: 16,
        leadMs: 90,
        startLeadMs: 30,
        microDensity: 1.66,
        sourceSpread: 1.18,
        jitter: 0.54,
        maxGrainsPerWindow: 64
      },
      "grainy"
    ),
    diagnosticStrict: Jr(
      {
        ...ou.flowing,
        preset: "custom",
        powerMode: "safe",
        windowMs: 78,
        stepMs: 38,
        leadMs: 104,
        startLeadMs: 38,
        microDensity: 0.76,
        sourceSpread: 0.78,
        jitter: 0.08,
        maxGrainsPerWindow: 18
      },
      "flowing"
    )
  },
  Lme = { protectMaterialTrack: !0, protectDrums: !0, protectBass: !0, avoidCatchUpBursts: !0 },
  AH = {
    burstRecorderSensitivity: "normal",
    exposeBrowserAppTherapist: !0,
    exposeRejectedEvents: !0
  },
  Bme = { ...AH, burstRecorderSensitivity: "strict" },
  wI = {
    holdGestureLoopWorkletBridge: !0,
    holdGestureLegacyFallback: !0,
    deferredSlot: !0,
    staleFailoverCandidates: !0,
    workletShadowMirroring: !0,
    liveReports: !0
  },
  Dme = { ...wI, workletShadowMirroring: !1 },
  RI = {
    holdGestureLoopWorkletBridge: !0,
    holdGestureLegacyFallback: !1,
    deferredSlot: !1,
    staleFailoverCandidates: !1,
    workletShadowMirroring: !1,
    liveReports: !1
  },
  Nme = { ...RI, holdGestureLoopWorkletBridge: !1, liveReports: !0 };
function Qc(e, t, n, r, a, o) {
  return {
    mode: e,
    grid: t,
    customSegmentsPerBar: Number(t),
    fallbackPressureFloor: n,
    fallbackFullPressure: r,
    holdLastValidUnderLoad: a,
    catchUpOnGrid: o
  };
}
const $i = {
  off64: Qc("off", "64", 0.9, 1, !1, !1),
  fallback32Balanced: Qc("fallback", "32", 0.72, 0.94, !0, !0),
  fallback32Pressure: Qc("fallback", "32", 0.66, 0.92, !0, !0),
  fallback32ParticlePressure: Qc("fallback", "32", 0.68, 0.92, !0, !0),
  fallback16Live: Qc("fallback", "16", 0.62, 0.88, !0, !0),
  fallback32LiveParticle: Qc("fallback", "32", 0.62, 0.88, !0, !0),
  fallback64BalancedParticle: Qc("fallback", "64", 0.72, 0.94, !0, !0),
  fallback64StudioParticle: Qc("fallback", "64", 0.78, 0.98, !0, !0),
  strict16: Qc("strict", "16", 0.5, 0.82, !0, !0)
};
function Cf(e) {
  return {
    ...e,
    preventCatchUpStorm: !0,
    preserveTransportContinuity: !0,
    preserveLastValidPitch: !0,
    voiceEngineMode: "legacy"
  };
}
function kf(e, t, n, r, a, o) {
  return {
    mode: e,
    enabled: t,
    minAmbientMotionScale: n,
    attackMs: r,
    releaseMs: a,
    preserveRingWaveMotion: !0,
    preserveImpactImpulse: !0,
    impactPreserveWindowMs: o
  };
}
function Pf(e, t, n, r, a, o) {
  return {
    mode: e,
    enabled: t,
    pressureFloor: n,
    fullEffectPressure: r,
    minAudioIntentScale: a,
    minFlushAdmissionScale: o,
    preserveStrongImpacts: !0,
    smoothAfterCrisisDistribution: !0
  };
}
function If(e) {
  return { timeBasis: "hybrid", preserveStrongImpacts: !0, ...e };
}
function Ef(e, t, n, r, a) {
  return {
    admissionMode: e,
    maxDeferralMs: t,
    staleDropMs: n,
    preserveStrongAttacks: r,
    specialPathIsolation: a
  };
}
function Ff(e) {
  return { ...e, stableLanes: Lme, diagnostics: e.diagnostics ?? AH };
}
const CI = {
    "open-687": Ff({
      id: "open-687",
      label: "Open",
      lineage: "6.8.7-style openness",
      summary:
        "More events are allowed to sound; suitable when musical density matters more than strict pressure safety.",
      granularRootFollow: Cf({
        mode: "grainy",
        settings: Rf.open,
        quantization: $i.off64,
        densityReductionUnderLoad: 0.12,
        lateGrainStrategy: "short-catch-up",
        staleWindowMs: 42,
        overloadStrategy: "reduce-density"
      }),
      particles: If({
        intentMode: "open",
        catchUpStrategy: "smear",
        crisisMode: "off",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 18,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 8,
        maxAudioIntentsPerFrame: 14,
        ambientMotion: kf("off", !1, 1, 600, 900, 180),
        loadReduction: Pf("off", !1, 1, 1, 1, 1),
        quantization: $i.off64,
        preferDiverseImpacts: !1
      }),
      waveStarter: Ef("open", 14, 30, !0, wI)
    }),
    balanced: Ff({
      id: "balanced",
      label: "Balanced",
      lineage: "gemeinsamer Ausgangspunkt",
      summary:
        "Preserves Root Follow flow and protects particles/Wave Starter without heavy thinning.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.balanced,
        quantization: $i.fallback32Balanced,
        densityReductionUnderLoad: 0.12,
        lateGrainStrategy: "smear",
        staleWindowMs: 96,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "diverse",
        catchUpStrategy: "smear",
        crisisMode: "quantization-loosening",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 14,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 6,
        maxAudioIntentsPerFrame: 10,
        ambientMotion: kf("gentle", !0, 0.82, 650, 1100, 180),
        loadReduction: Pf("soft-taper", !0, 0.78, 0.96, 0.78, 0.78),
        quantization: $i.fallback64BalancedParticle,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("defer", 8, 18, !0, Dme)
    }),
    "pressure-safe-6879": Ff({
      id: "pressure-safe-6879",
      label: "Drucksicher",
      lineage: "6.8.79-artige Entlastung",
      summary:
        "Reduces pressure and catch-up waves; particles are shaped more aggressively as audio intents.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.pressureSafe,
        quantization: $i.fallback32Pressure,
        densityReductionUnderLoad: 0.42,
        lateGrainStrategy: "drop",
        staleWindowMs: 22,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "pressure-safe",
        catchUpStrategy: "drop",
        crisisMode: "quantization-pyramid",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 12,
        pyramidMaxSubdivision: 4,
        liberationMaxEventsPerWindow: 4,
        maxAudioIntentsPerFrame: 7,
        ambientMotion: kf("gentle", !0, 0.76, 520, 950, 190),
        loadReduction: Pf("adaptive-thin", !0, 0.72, 0.96, 0.62, 0.64),
        quantization: $i.fallback32ParticlePressure,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("pressure-gated", 7, 14, !0, RI)
    }),
    "live-protection": Ff({
      id: "live-protection",
      label: "Live-Schutz",
      lineage: "Stabile Lanes zuerst",
      summary:
        "Material Track, drum/bass, and Root Follow continuity are protected; particles sacrifice detail early.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.pressureSafe,
        quantization: $i.fallback16Live,
        densityReductionUnderLoad: 0.48,
        lateGrainStrategy: "freeze",
        staleWindowMs: 20,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "soloistic",
        catchUpStrategy: "jump",
        crisisMode: "stability-first",
        smoothBeforeThin: !1,
        maxMicroDelayMs: 8,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 3,
        maxAudioIntentsPerFrame: 5,
        ambientMotion: kf("viscous", !0, 0.66, 420, 900, 220),
        loadReduction: Pf("adaptive-thin", !0, 0.68, 0.94, 0.58, 0.6),
        quantization: $i.fallback32LiveParticle,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("pressure-gated", 6, 12, !0, RI)
    }),
    "studio-density": Ff({
      id: "studio-density",
      label: "Studio Density",
      lineage: "Dichte bewusst erlauben",
      summary:
        "Allows more grains and particles but raises diagnostic warnings earlier for browser/app pressure.",
      granularRootFollow: Cf({
        mode: "grainy",
        settings: Rf.studioDensity,
        quantization: $i.off64,
        densityReductionUnderLoad: 0.16,
        lateGrainStrategy: "short-catch-up",
        staleWindowMs: 38,
        overloadStrategy: "reduce-density"
      }),
      particles: If({
        intentMode: "textural",
        catchUpStrategy: "smear",
        crisisMode: "quantization-liberation",
        smoothBeforeThin: !0,
        maxMicroDelayMs: 20,
        pyramidMaxSubdivision: 2,
        liberationMaxEventsPerWindow: 9,
        maxAudioIntentsPerFrame: 15,
        ambientMotion: kf("gentle", !0, 0.86, 700, 1250, 170),
        loadReduction: Pf("soft-taper", !0, 0.84, 0.99, 0.82, 0.84),
        quantization: $i.fallback64StudioParticle,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("defer", 10, 22, !0, wI)
    }),
    "diagnostic-strict": Ff({
      id: "diagnostic-strict",
      label: "Diagnostic Strict",
      lineage: "Strict-Test-/Vergleichsmodus",
      summary: "Strict drop/reject visibility for harness and browser/app comparisons.",
      granularRootFollow: Cf({
        mode: "flowing",
        settings: Rf.diagnosticStrict,
        quantization: $i.strict16,
        densityReductionUnderLoad: 0.55,
        lateGrainStrategy: "drop",
        staleWindowMs: 16,
        overloadStrategy: "continue-last-valid"
      }),
      particles: If({
        intentMode: "pressure-safe",
        catchUpStrategy: "drop",
        crisisMode: "stability-first",
        smoothBeforeThin: !1,
        maxMicroDelayMs: 6,
        pyramidMaxSubdivision: 1,
        liberationMaxEventsPerWindow: 2,
        maxAudioIntentsPerFrame: 4,
        ambientMotion: kf("viscous", !0, 0.6, 360, 820, 240),
        loadReduction: Pf("emergency-thin", !0, 0.62, 0.9, 0.44, 0.46),
        quantization: $i.strict16,
        preferDiverseImpacts: !0
      }),
      waveStarter: Ef("pressure-gated", 5, 10, !1, Nme),
      diagnostics: Bme
    })
  },
  Ome = [
    "open-687",
    "balanced",
    "pressure-safe-6879",
    "live-protection",
    "studio-density",
    "diagnostic-strict"
  ];
function F2(e) {
  return CI[e ?? "balanced"] ?? CI.balanced;
}
const T2 = (e) => (CI[e] ? e : "balanced");
function _me(e) {
  const t = F2(e.activePresetId),
    n = F2(e.particlePresetId),
    r = F2(e.waveStarterPresetId);
  return {
    activePresetId: t.id,
    particlePresetId: n.id,
    waveStarterPresetId: r.id,
    particleCrisisMode: e.particleCrisisMode,
    particleAmbientMotionMode: e.particleAmbientMotionMode,
    particleLoadReductionMode: e.particleLoadReductionMode,
    rootFollowQuantizationMode: e.rootFollowQuantizationMode,
    rootFollowQuantizationGrid: e.rootFollowQuantizationGrid,
    rootFollowQuantizationCustomSegments: e.rootFollowQuantizationCustomSegments,
    rootFollowVoiceEngineMode: e.rootFollowVoiceEngineMode,
    particleQuantizationMode: e.particleQuantizationMode,
    particleQuantizationGrid: e.particleQuantizationGrid,
    particleQuantizationCustomSegments: e.particleQuantizationCustomSegments,
    presetIds: Ome,
    selectedPreset: t,
    selectedParticlePreset: n,
    selectedWaveStarterPreset: r,
    currentGranularMode: e.currentGranularMode,
    currentGranularSettings: e.currentGranularSettings,
    audioBurstRecorder: e.audioBurstRecorder,
    onPresetChange: (a) => {
      const o = T2(a);
      (e.setActivePresetId(o), e.setParticlePresetId(o), e.setWaveStarterPresetId(o));
    },
    onParticlePresetChange: (a) => e.setParticlePresetId(T2(a)),
    onWaveStarterPresetChange: (a) => e.setWaveStarterPresetId(T2(a)),
    onParticleCrisisModeChange: (a) => e.setParticleCrisisMode(a),
    onParticleAmbientMotionModeChange: (a) => e.setParticleAmbientMotionMode(a),
    onParticleLoadReductionModeChange: (a) => e.setParticleLoadReductionMode(a),
    onRootFollowQuantizationModeChange: (a) => e.setRootFollowQuantizationMode(a),
    onRootFollowQuantizationGridChange: (a) => e.setRootFollowQuantizationGrid(a),
    onRootFollowQuantizationCustomSegmentsChange: (a) =>
      e.setRootFollowQuantizationCustomSegments(a),
    onRootFollowVoiceEngineModeChange: (a) => e.setRootFollowVoiceEngineMode(a),
    onParticleQuantizationModeChange: (a) => e.setParticleQuantizationMode(a),
    onParticleQuantizationGridChange: (a) => e.setParticleQuantizationGrid(a),
    onParticleQuantizationCustomSegmentsChange: (a) => e.setParticleQuantizationCustomSegments(a),
    onApplyGranularRootFollowPreset: () =>
      e.applyGranularRootFollowSettings(t.granularRootFollow.settings, t.granularRootFollow.mode)
  };
}
function zme({ nParamsUI: e, updateNParams: t }) {
  return {
    rootFollowGranulation: {
      mode: e.rootFollowLoopGranulationMode,
      settings: e.rootFollowGranularSettings
    },
    updateRootFollowGranularSettings: (n, r) =>
      t({ rootFollowGranularSettings: n, rootFollowLoopGranulationMode: r })
  };
}
function jme({ uiPolicyState: e, rootFollowGranulationSource: t, audioBurstRecorder: n }) {
  const { rootFollowGranulation: r, updateRootFollowGranularSettings: a } = zme(t);
  return {
    activePresetId: e.performanceCrisisPresetId,
    particlePresetId: e.particleCrisisPresetId,
    waveStarterPresetId: e.waveStarterCrisisPresetId,
    particleCrisisMode: e.particleCrisisMode,
    particleAmbientMotionMode: e.particleAmbientMotionMode,
    particleLoadReductionMode: e.particleLoadReductionMode,
    rootFollowQuantizationMode: e.rootFollowQuantizationMode,
    rootFollowQuantizationGrid: e.rootFollowQuantizationGrid,
    rootFollowQuantizationCustomSegments: e.rootFollowQuantizationCustomSegments,
    rootFollowVoiceEngineMode: e.rootFollowVoiceEngineMode,
    particleQuantizationMode: e.particleQuantizationMode,
    particleQuantizationGrid: e.particleQuantizationGrid,
    particleQuantizationCustomSegments: e.particleQuantizationCustomSegments,
    currentGranularMode: r.mode,
    currentGranularSettings: Jr(r.settings, r.mode),
    audioBurstRecorder: n,
    setActivePresetId: e.setPerformanceCrisisPresetId,
    setParticlePresetId: e.setParticleCrisisPresetId,
    setWaveStarterPresetId: e.setWaveStarterCrisisPresetId,
    setParticleCrisisMode: e.setParticleCrisisMode,
    setParticleAmbientMotionMode: e.setParticleAmbientMotionMode,
    setParticleLoadReductionMode: e.setParticleLoadReductionMode,
    setRootFollowQuantizationMode: e.setRootFollowQuantizationMode,
    setRootFollowQuantizationGrid: e.setRootFollowQuantizationGrid,
    setRootFollowQuantizationCustomSegments: e.setRootFollowQuantizationCustomSegments,
    setRootFollowVoiceEngineMode: e.setRootFollowVoiceEngineMode,
    setParticleQuantizationMode: e.setParticleQuantizationMode,
    setParticleQuantizationGrid: e.setParticleQuantizationGrid,
    setParticleQuantizationCustomSegments: e.setParticleQuantizationCustomSegments,
    applyGranularRootFollowSettings: a
  };
}
function Gme(e) {
  return "drumPatterns" in e && "drumKits" in e && "bassPatterns" in e && "bassPreviewContext" in e;
}
function Hme(e) {
  return Gme(e) ? e : Ime(e);
}
function Vme(e) {
  return (
    "onStartAudioBurstRecorder" in e &&
    "onStopAudioBurstRecorder" in e &&
    "onExportAudioBurstRecorder" in e
  );
}
function Wme(e) {
  return Vme(e) ? e : Rme(e);
}
function qme(e) {
  return (
    "activePresetId" in e &&
    "currentGranularSettings" in e &&
    "applyGranularRootFollowSettings" in e
  );
}
function Qme(e) {
  return qme(e) ? e : jme(e);
}
function Ume(e) {
  return "particleGradientPresets" in e && "agentKeys" in e && "particleVolumeMax" in e;
}
function Kme(e) {
  return Ume(e) ? e : Eme(e);
}
function $me(e) {
  return "nParamsUI" in e && "gridTempoBpm" in e && !("trafficRefs" in e) && !("toneActions" in e);
}
function Xme(e) {
  return $me(e) ? e : Tme(e);
}
function Yme({
  materialTrack: e,
  burstDiagnostics: t,
  performanceCrisis: n,
  resonanceControl: r,
  particleSystem: a
}) {
  return {
    materialTrackPanelProps: Hme(e),
    burstDiagnosticsPanelProps: Wme(t),
    performanceCrisisPanelProps: _me(Qme(n)),
    resonanceControlRuntimeProps: Fme(Xme(r)),
    particleSystemRuntimeProps: Kme(a)
  };
}
function Jme({
  roomGate: e,
  resonanceScreenMount: t,
  roomSceneMount: n,
  performanceCrisisPanelMount: r
}) {
  return { ...e, ...t, ...n, ...r };
}
function Zme({
  room: e,
  setRoom: xsSetRoom,
  resonanceScreen: t,
  roomScenes: n,
  performanceCrisisPanelProps: r
}) {
  return Tue({ ...t, room: e, ...n, setRoom: xsSetRoom, performanceCrisisPanelProps: r });
}
function epe({
  room: e,
  setRoom: xsSetRoom,
  resonanceScreen: t,
  roomScenes: n,
  performanceCrisisPanelProps: r
}) {
  const a = Jme({
    roomGate: { room: e, setRoom: xsSetRoom },
    resonanceScreenMount: { resonanceScreen: t },
    roomSceneMount: { roomScenes: n },
    performanceCrisisPanelMount: { performanceCrisisPanelProps: r }
  });
  return Zme(a);
}
function tpe({ exportContextSource: e, recovery: t, ...n }) {
  return { ...n, exportContext: e, rootFollowRecoveryActions: t };
}
function npe({ selection: e, particlePresets: t, agentActions: n }) {
  return { selection: e, presetCatalogSource: { particlePresets: t }, agentActions: n };
}
function rpe({
  materialTrack: e,
  burstDiagnostics: t,
  performanceCrisis: n,
  resonanceControl: r,
  particleSystem: a
}) {
  return {
    materialTrack: e,
    burstDiagnostics: tpe(t),
    performanceCrisis: n,
    resonanceControl: r,
    particleSystem: npe(a)
  };
}
const Wl = {
    enabled: !0,
    volume: 0.72,
    carrier: 0.78,
    sub: 0.55,
    formant: 0.7,
    overtone: 0.62,
    drive: 0.58,
    air: 0.5
  },
  tp = (e, t = 1.5) => (Number.isFinite(e) ? Math.max(0, Math.min(t, e)) : 0),
  ape = (e) => ({
    enabled: e?.enabled ?? Wl.enabled,
    volume: tp(e?.volume ?? Wl.volume, 1.5),
    carrier: tp(e?.carrier ?? Wl.carrier),
    sub: tp(e?.sub ?? Wl.sub),
    formant: tp(e?.formant ?? Wl.formant),
    overtone: tp(e?.overtone ?? Wl.overtone),
    drive: tp(e?.drive ?? Wl.drive),
    air: tp(e?.air ?? Wl.air)
  }),
  ipe = () => ({ obs: 0, raw: 0 }),
  spe = (e) => {
    const t = e.createBuffer(1, Math.max(1, e.sampleRate), e.sampleRate),
      n = t.getChannelData(0);
    for (let r = 0; r < n.length; r += 1) n[r] = Math.random() * 2 - 1;
    return t;
  };
function lpe(e, t, n, r) {
  if (t._semanticDevice) return t._semanticDevice;
  if (!e || !n || typeof n.connect != "function") return null;
  const a = e.createOscillator(),
    o = e.createOscillator(),
    i = e.createGain(),
    s = e.createGain(),
    l = e.createOscillator(),
    c = e.createBufferSource(),
    d = e.createBiquadFilter(),
    p = e.createGain(),
    f = e.createGain();
  ((a.type = "triangle"),
    (o.type = "square"),
    (l.type = "sawtooth"),
    (i.gain.value = 1e-4),
    (s.gain.value = 0),
    (p.gain.value = 1e-4),
    (f.gain.value = 1e-4),
    (c.buffer = r ?? spe(e)),
    (c.loop = !0),
    (d.type = "lowpass"),
    (d.frequency.value = 120),
    (d.Q.value = 0.5),
    a.connect(s),
    s.connect(o.frequency),
    o.connect(i),
    l.connect(d),
    c.connect(d),
    d.connect(p),
    i.connect(f),
    p.connect(f),
    f.connect(n),
    a.start(),
    o.start(),
    l.start(),
    c.start());
  const b = {
    modulatorA: a,
    modulatorB: o,
    fmOutput: i,
    crossModIndex: s,
    rawSub: l,
    rawNoise: c,
    rawFilter: d,
    rawOutput: p,
    deviceMaster: f
  };
  return ((t._semanticDevice = b), b);
}
const upe = (e, t = 0) => (Number.isFinite(e) ? Number(e) : t),
  co = (e, t = 0, n = 1, r = t) => {
    const a = upe(e, r);
    return Math.max(t, Math.min(n, a));
  },
  dpe = () => {
    const t = new Float32Array(1024);
    for (let n = 0; n < 1024; n += 1) {
      const r = (n / 1023) * 2 - 1;
      t[n] = Math.tanh(Math.sin(r * Math.PI * 2.1) * 1.45 + r * 0.58) * 0.92;
    }
    return t;
  },
  mpe = () => ({ relationEnergy: 0, interference: 0, sparkle: 0 });
function hpe(e, t, n) {
  if (t._topologicalResonator) return t._topologicalResonator;
  if (!e || !n || typeof n.connect != "function") return null;
  const r = [];
  for (let p = 0; p < 3; p += 1) {
    const f = e.createOscillator(),
      b = e.createGain();
    ((f.type = p === 0 ? "sine" : p === 1 ? "triangle" : "sine"),
      (b.gain.value = 1e-4),
      f.connect(b),
      r.push({ osc: f, gain: b, fmSends: [] }));
  }
  r.forEach((p, f) => {
    r.forEach((b, g) => {
      if (f === g) return;
      const y = e.createGain();
      ((y.gain.value = 0), p.osc.connect(y), y.connect(b.osc.frequency), (p.fmSends[g] = y));
    });
  });
  const a = e.createGain();
  a.gain.value = 1e-4;
  const o = e.createWaveShaper();
  ((o.curve = dpe()), (o.oversample = "2x"), a.connect(o));
  const i = e.createGain();
  i.gain.value = 1e-4;
  const l = [0.014, 0.021, 0.031, 0.043].map((p) => {
      const f = e.createDelay(0.12),
        b = e.createGain(),
        g = e.createGain();
      return (
        (f.delayTime.value = p),
        (b.gain.value = 0.22),
        (g.gain.value = 1e-4),
        f.connect(b),
        b.connect(f),
        f.connect(g),
        g.connect(i),
        o.connect(f),
        { delay: f, feedback: b, wet: g }
      );
    }),
    c = e.createGain();
  ((c.gain.value = 1e-4),
    r.forEach((p) => {
      (p.gain.connect(c), p.gain.connect(a));
    }),
    i.connect(c),
    c.connect(n),
    r.forEach((p) => p.osc.start()));
  const d = {
    voices: r,
    interferenceInput: a,
    interferenceShaper: o,
    combFilters: l,
    combSum: i,
    masterGain: c
  };
  return ((t._topologicalResonator = d), d);
}
function gpe(e, t, n, r) {
  return { semantic: lpe(e, t, n, r), topological: hpe(e, t, n) };
}
const nt = (e, t = 0, n = 1) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t),
  ype = () => ({ tension: 0, rawTension: 0, voidPressure: 0, splash: 0 });
function Spe(e, t, n, r, a) {
  ((t.tension = 0),
    (t.rawTension = 0),
    (t.voidPressure = 0),
    (t.splash = 0),
    (n.obs = 0),
    (n.raw = 0),
    (r.relationEnergy = 0),
    (r.interference = 0),
    (r.sparkle = 0),
    e.myzelMasterGain?.gain.setTargetAtTime(1e-4, a, 0.05),
    e.myzelConstellationGains.forEach((o) => o.gain.setTargetAtTime(1e-4, a, 0.04)),
    e.myzelDriveGain?.gain.setTargetAtTime(1, a, 0.06),
    e.myzelColorPostGain?.gain.setTargetAtTime(1, a, 0.06),
    e.myzelAirSend?.gain.setTargetAtTime(1e-4, a, 0.05),
    e.myzelAirWetGain?.gain.setTargetAtTime(1e-4, a, 0.08),
    e.myzelAirFeedback?.gain.setTargetAtTime(0.35, a, 0.08),
    e._semanticDevice?.deviceMaster.gain.setTargetAtTime(1e-4, a, 0.05),
    e._topologicalResonator?.masterGain.gain.setTargetAtTime(1e-4, a, 0.05));
} // P3: retire only explicitly owned Myzel nodes after a finite OFF fade.
// Never traverse nexusRefs as a whole: it also contains protected music lanes.
function __xenRetireMyzelNodes(ctx, nodes, masters = [], seconds = 0.16) {
  const owned = new Set();
  function collect(value) {
    if (!value || typeof value !== "object" || owned.has(value)) return;
    if (typeof value.disconnect === "function") {
      owned.add(value);
      return;
    }
    if (Array.isArray(value)) {
      for (const child of value) collect(child);
    } else if (Object.prototype.toString.call(value) === "[object Object]") {
      for (const child of Object.values(value)) collect(child);
    }
  }
  for (const node of nodes) collect(node);
  if (!owned.size) return;
  const now = ctx.currentTime,
    fade = ctx.state === "running" ? seconds : 0;
  for (const master of masters)
    try {
      master?.gain.cancelScheduledValues(now);
      master?.gain.setTargetAtTime(0, now, 0.02);
    } catch {}
  for (const node of owned)
    if (typeof node.stop === "function")
      try {
        node.stop(now + fade);
      } catch {}
  const detach = () => {
    for (const node of owned)
      try {
        node.disconnect();
      } catch {}
  };
  if (fade > 0) setTimeout(detach, Math.ceil(fade * 1000) + 8);
  else detach();
}
const __xenLegacyMyzelFields = [
  "myzelCarrierOsc",
  "myzelSubOsc",
  "myzelCarrierGain",
  "myzelSubGain",
  "myzelBodyGain",
  "myzelLowpass",
  "myzelPan",
  "myzelDriveGain",
  "myzelDriveShaper",
  "myzelColorPostGain",
  "myzelAirSend",
  "myzelAirWetGain",
  "myzelAirDelay",
  "myzelAirFeedback",
  "myzelAirHighpass",
  "myzelMasterGain",
  "myzelFormantFilters",
  "myzelFormantGains",
  "myzelOvertoneOscs",
  "myzelOvertoneGains",
  "myzelConstellationFilter",
  "myzelConstellationOscs",
  "myzelConstellationGains",
  "_semanticDevice",
  "_topologicalResonator"
];
function __xenParkLegacyMyzel(ctx, refs) {
  const nodes = __xenLegacyMyzelFields.map((key) => refs[key]);
  const masters = [
    refs.myzelMasterGain,
    refs.myzelAirWetGain,
    refs._semanticDevice?.deviceMaster,
    refs._topologicalResonator?.masterGain
  ];
  for (const key of __xenLegacyMyzelFields) refs[key] = Array.isArray(refs[key]) ? [] : null;
  __xenRetireMyzelNodes(ctx, nodes, masters);
}
/* DEAD-MYZEL-01: the old Mycelium colour voice (vpe) never ran: Tpe passes myzelEnabled && !installationAudible, and
   myzelEnabled and installationSoundEnabled are only ever set together (toggle, Nodal autostart, leave, session, cold room).
   What stays is the park branch with its old dependencies, so legacy nodes built elsewhere (warmup) are still parked. */
function Ape(e) {
  const {
    audioCtx: t,
    nexusActive: n,
    nexusRefs: r,
    myzelEnabled: a,
    myzelTopologyMode: o,
    nParamsUI: i,
    getInterpreterMyzelBaseHz: s,
    ensureMyzelSynth: l,
    refs: c,
    policies: d
  } = e;
  P.useEffect(() => {
    if (!t) return;
    const b = r.current;
    Spe(
      b,
      c.myzelAudioFieldEnvelopeRef.current,
      c.semanticInteractionEnvelopeRef.current,
      c.topologicalResonatorEnvelopeRef.current,
      t.currentTime
    );
    c.myzelFieldSpaceBoostRef.current = 0;
    __xenParkLegacyMyzel(t, b);
  }, [
    t,
    n,
    r,
    a,
    o,
    i.bassRootMode,
    i.bassRootHz,
    s,
    l,
    d.myzelDriveEnabled,
    d.droneMinFreq,
    d.droneMaxFreq
  ]);
}
const eS = (e) => {
    if (!e) return null;
    if (e.toLowerCase() === "root") return 1;
    const t = e.match(/(\d+)\/(\d+)/);
    if (!t) return null;
    const n = Number(t[1]),
      r = Number(t[2]);
    return !Number.isFinite(n) || !Number.isFinite(r) || r === 0 ? null : n / r;
  },
  xpe = (e) =>
    Object.entries(e ?? {})
      .map(([t, n]) => ({ label: t, ratio: eS(t), amount: clampNum(n ?? 0, 0, 1) }))
      .filter((t) => t.ratio !== null && t.amount > 0.01)
      .sort((t, n) => n.amount - t.amount)
      .slice(0, 3),
  Mpe = (e, t) => {
    const n = eS(e);
    if (!n || !t.length) return 0;
    let r = 0;
    for (const a of t) {
      const o = Math.abs(Math.log2(n / a) * 1200),
        i = clampNum(1 - o / 130, 0, 1);
      i > r && (r = i);
    }
    return r;
  },
  c0 = (e, t, n) => e + (t - e) * clampNum(n, 0, 1),
  Ppe = (e, t, n) => myzelGCreate(e, t, n),
  Ipe = () => ({
    nodeOsc: null,
    nodeOvertoneOsc: null,
    nodeColorOsc: null,
    nodeNoiseSource: null,
    nodeHoldGain: null,
    nodeAccentGain: null,
    nodeColorGain: null,
    nodeNoiseGain: null,
    nodeDriveGain: null,
    nodeDriveShaper: null,
    nodeMasterGain: null,
    nodePan: null,
    nodeFilter: null,
    demoRootOsc: null,
    demoRootSubOsc: null,
    demoRootGain: null,
    demoRootSubGain: null,
    demoRootFilter: null,
    demoRootPan: null,
    demoRootMasterGain: null,
    activeNodeLabel: null,
    activeNodeKey: null,
    activeNodeFreq: 0,
    lastAccentAt: -1 / 0,
    wasActive: !1,
    activationStartedAt: -1 / 0,
    relationTensionEnv: 0,
    relationTensionRaw: 0,
    voidPressureEnv: 0,
    tensionReleaseSplash: 0
  }),
  Epe = (e, t, n) => myzelGUpdate(e, t, n);
function Fpe(e) {
  const {
      installationAudible: installationAudible = true,
      audioCtx: t,
      myzelEnabled: n,
      myzelTopologyMode: r,
      myzelTopologyModeRef: a,
      nParamsUI: o,
      getInterpreterMyzelBaseHz: i,
      getLiveMasterBus: s,
      refs: l,
      policies: c
    } = e,
    d = P.useRef(i),
    p = P.useRef(s),
    f = P.useRef(c.isInstallationResidentBallCouplingActive);
  ((d.current = i),
    (p.current = s),
    (f.current = c.isInstallationResidentBallCouplingActive),
    P.useEffect(() => {
      if (!t) return;
      const active = n && installationAudible;
      if (active) {
        const b = p.current(t, "space");
        Ppe(t, l.myzelLegacyAudioRef.current, b);
      }
      const g = (A) => {
        Epe(t, l.myzelLegacyAudioRef.current, {
          enabled: A,
          audible: installationAudible,
          mode: "installation",
          couplingEnabled: f.current(
            l.installationSharedFieldActiveRef.current,
            l.installationFieldConfigRef.current
          ),
          rootHz: o.bassRootMode === "fixed" ? o.bassRootHz : d.current(),
          snapshot: l.myceliumSnapshotRef.current,
          mix: l.myzelInstallationMixRef.current
        });
      };
      if (!n || !installationAudible) {
        g(!1);
        return;
      }
      let y = 0;
      const x = () => {
        (g(!0), (y = requestAnimationFrame(x)));
      };
      return ((y = requestAnimationFrame(x)), () => cancelAnimationFrame(y));
    }, [t, n, r, a, o.bassRootMode, o.bassRootHz, installationAudible]));
}
function Tpe(e) {
  (Ape({ ...e, myzelEnabled: e.myzelEnabled && !e.installationAudible }),
    Fpe({ ...e, installationAudible: e.installationAudible && !e.installationHumMuted }));
}
const Lpe = ({
    installationFieldConfig: e,
    installationFieldConfigRef: t,
    savedResidentConstellations: n,
    room3BodyEnabled: r,
    room3BodyEnabledRef: a,
    room3BodyControls: o,
    room3BodyControlsRef: i
  }) => {
    (P.useEffect(() => {
      t.current = e;
    }, [e, t]),
      P.useEffect(() => {
        bH(n);
      }, [n]),
      P.useEffect(() => {
        a.current = r;
      }, [r, a]),
      P.useEffect(() => {
        i.current = o;
      }, [o, i]));
  },
  Bpe = ({
    myzelTopologyMode: e,
    myzelTopologyModeRef: t,
    myzelInstallationMix: n,
    myzelInstallationMixRef: r,
    myzelInterpreterMix: a,
    myzelInterpreterMixRef: o,
    myzelCentralColorMixer: i,
    myzelCentralColorMixerRef: s
  }) => {
    (P.useEffect(() => {
      t.current = e;
    }, [e, t]),
      P.useEffect(() => {
        r.current = n;
      }, [n, r]),
      P.useEffect(() => {
        o.current = a;
      }, [a, o]),
      P.useEffect(() => {
        s.current = ape(i);
      }, [i, s]));
  },
  Dpe = ({ nodalDeviceMatrix: e, nodalDeviceMatrixRef: t }) => {
    P.useEffect(() => {
      t.current = eT(e);
    }, [e, t]);
  },
  Npe = (e) => {
    (Lpe(e), Bpe(e), Dpe(e));
  },
  Ope = (e) => {
    const t = P.useCallback(
        (a, o) => {
          e((i) => tI(i, a, { enabled: o }));
        },
        [e]
      ),
      n = P.useCallback(
        (a, o) => {
          e((i) => tI(i, a, { amount: o }));
        },
        [e]
      ),
      r = P.useCallback(
        (a, o, i) => {
          e((s) => qae(s, a, o, i));
        },
        [e]
      );
    return {
      handleNodalDeviceEnabledChange: t,
      handleNodalDeviceAmountChange: n,
      handleNodalDeviceTargetChange: r
    };
  },
  Fd = () => ({
    tension: 0,
    slimLayers: 0,
    rawReality: 0,
    maxEnergy: 0,
    dominantFreq: 0,
    activeNodeLabel: null,
    activeNodeId: null,
    activeNodeFreq: 0,
    cursorNormalizedX: 0.5,
    cursorNormalizedY: 0.5,
    myceliumBallSpeed: 0,
    nodeEnergyByLabel: {},
    layoutSpread: 0,
    nearestNodeLabel: null,
    nearestNodeId: null,
    nearestNodeFreq: 0,
    nearestNodeEnergy: 0,
    ballToNearestNodeNormDist: 1,
    coherence: 0.5,
    tensionField: 0,
    constellationRatios: [1.25, 1.5, 1.875],
    constellationTension: 0,
    constellationFlux: 0,
    constellationBrightness: 0.5,
    constellationCentroidX: 0.5,
    constellationCentroidY: 0.5,
    myzelRelationTension: 0,
    myzelVoidPressure: 0,
    myzelLocalRoughness: 0,
    myzelLocalBrightness: 0.5,
    myzelLocalBody: 0.5,
    myzelLocalFormant: 0.5,
    myzelSpatialWavefolder: 0,
    myzelSpatialFormant: 0,
    myzelSpatialShimmer: 0,
    myzelSpatialBitcrusher: 0,
    myzelSpatialSub: 0,
    myzelSpatialResonator: 0,
    myzelSpatialGrainBlur: 0,
    myzelSpatialDrive: 0,
    myzelSpatialChorus: 0,
    myzelSpatialSpectralTilt: 0.5,
    myzelSpatialQ: 0.35,
    myzelClusterMass: 0,
    myzelGestaltAsymmetry: 0,
    myzelGestaltLinearity: 0,
    myzelPaletteGlassAir: 0.28,
    myzelPaletteMetalCluster: 0,
    myzelPaletteReedFormant: 0,
    myzelPaletteUnstableNoise: 0,
    myzelPaletteWarmChoir: 0.72,
    myzelNearestPresetId: null,
    myzelNearestPresetLabel: null,
    myzelNearestPrimaryFamily: null,
    myzelNearestAuraStrength: 0,
    myzelNearestAuraRadius: 0,
    myzelNearestModuleTypes: [],
    myzelTopologicalRelations: [],
    nodalRelationLayer: null,
    myzelTopologicalRelationCount: 0,
    myzelPrimaryRelationInterference: 0,
    myzelPrimaryRelationSparkle: 0,
    myzelPrimaryRelationRatioA: 1,
    myzelPrimaryRelationRatioB: 1
  }),
  wH = (e, t) => clampNum(e / t, 0, 1),
  _pe = (e) => {
    if (!e) return null;
    if (e.toLowerCase() === "root") return 1;
    const t = e.match(/(\d+)\/(\d+)/);
    if (!t) return null;
    const n = Number(t[1]),
      r = Number(t[2]);
    return !Number.isFinite(n) || !Number.isFinite(r) || r === 0 ? null : n / r;
  },
  zpe = (e) =>
    Object.entries(e.nodeEnergyByLabel)
      .map(([t, n]) => {
        let r = n;
        return (
          t === e.activeNodeLabel && (r += 0.24),
          t === e.nearestNodeLabel && (r += 0.18),
          [t, r]
        );
      })
      .sort((t, n) => n[1] - t[1])
      .slice(0, 3),
  jpe = (e) => {
    let t = e;
    for (; t < 240;) t *= 2;
    for (; t > 2600;) t /= 2;
    return clampNum(t, 220, 2800);
  };
function IT(e, t) {
  const n = clampNum(t, 0, 1),
    r = clampNum(e.maxEnergy, 0, 1),
    a = clampNum(e.rawReality, 0, 1),
    o = clampNum(e.tension, 0, 1),
    i = clampNum(e.slimLayers, 0, 1),
    s = wH(e.myceliumBallSpeed, 12),
    l = clampNum(e.constellationTension ?? 0, 0, 1),
    c = clampNum(e.constellationFlux ?? 0, 0, 1),
    d = clampNum(e.constellationBrightness ?? 0.5, 0, 1),
    p = clampNum(((r - 0.5) * 0.18 + (a - 0.5) * 0.1 + (d - 0.5) * 0.12) * n, -0.16, 0.16),
    f = clampNum((s * 0.13 + o * 0.05 + c * 0.08) * n, 0, 0.22),
    b = clampNum((s * 0.06 + (1 - i) * 0.04 + c * 0.05 + l * 0.03) * n, 0, 0.14),
    g = 1 - clampNum(e.cursorNormalizedY, 0, 1),
    y = clampNum(e.cursorNormalizedX * 0.5 + g * 0.2 + d * 0.3, 0, 1),
    x = lerpNum(240, 2800, y),
    A = clampNum(e.layoutSpread, 0, 1),
    M = lerpNum(9.5, 1.8, A),
    v = clampNum((r * 0.55 + e.nearestNodeEnergy * 0.2 + l * 0.15 + c * 0.1) * n, 0, 1),
    w = clampNum(0.04 + v * 0.18 + s * 0.04 + g * 0.02 * n + d * 0.03, 0, 0.32);
  return {
    filterBias: p,
    vibratoBias: f,
    flangerBias: b,
    formantCenterHz: x,
    formantQ: M,
    formantWet: w
  };
}
function ET(e, t, n, r, a) {
  const o = clampNum(t, 0, 1),
    i = wH(e.myceliumBallSpeed, 12),
    s = clampNum(e.layoutSpread, 0, 1),
    l = clampNum(e.coherence, 0, 1),
    c = clampNum(e.tensionField, 0, 1),
    d = 1 - clampNum(e.ballToNearestNodeNormDist, 0, 1),
    p = clampNum(e.cursorNormalizedX, 0, 1),
    f = 1 - clampNum(e.cursorNormalizedY, 0, 1),
    b = zpe(e),
    g = (e.constellationRatios?.length ? e.constellationRatios : [1.25, 1.5, 1.875]).slice(0, 3),
    y = [1.25 + p * 0.45, 1.5 + s * 0.22, 1.875 - f * 0.18],
    x = b.map(([N], W) => {
      const V = _pe(N) ?? (N?.toLowerCase() === "root" ? 1 : null),
        U = y[W] ?? 1.25 + W * 0.25,
        H = a === "field" ? U : a === "ji" ? (V ?? U) : V ? lerpNum(U, V, 0.72) : U,
        q = g[W] ?? U,
        K = clampNum(0.18 + c * 0.22 + i * 0.1 + (e.constellationFlux ?? 0) * 0.16, 0.12, 0.58);
      return lerpNum(H, q, K);
    });
  for (; x.length < 3;) x.push(y[x.length] ?? 1.5);
  const A = b.map(([, N]) => clampNum(N, 0, 1.25));
  for (; A.length < 3;) A.push(0);
  const M = Math.max(
      0.001,
      A.reduce((N, W) => N + W, 0)
    ),
    v = A.map((N, W) => {
      const V = N / M,
        U = W === 0 ? 1 : W === 1 ? 0.78 : 0.6,
        H = 0.018 + V * 0.14,
        q = a === "field" ? H * (0.75 + s * 0.35) : H,
        K = 1 + (e.constellationTension ?? 0) * 0.22 + (e.constellationFlux ?? 0) * 0.28;
      return clampNum(q * U * (0.38 + o * 0.95) * K, 0.004, 0.22);
    }),
    w = clampNum(p * 0.62 + f * 0.38, 0, 1),
    k = x
      .map((N, W) => jpe(n * N * (W === 0 ? 6 : W === 1 ? 8 : 10)))
      .map((N, W) => {
        if (r === "scanner") {
          const U = 0.82 + w * (0.42 + W * 0.05) + (e.constellationBrightness ?? 0.5) * 0.08;
          return N * U;
        }
        if (r === "orbit") {
          const U = 0.92 + i * 0.1 + W * 0.015 + (0.5 - Math.abs(p - 0.5)) * 0.06;
          return N * U;
        }
        const V = 0.84 + d * 0.2 + c * 0.12;
        return N * V;
      })
      .map((N) => clampNum(N, 170, 3600)),
    I = A.map((N, W) => {
      const V = N / M,
        U =
          r === "pressure"
            ? 0.42 + d * 0.7 + c * 0.18
            : r === "orbit"
              ? 0.4 + l * 0.42 + i * 0.12
              : 0.38 + w * 0.5,
        H = 1 + (e.constellationTension ?? 0) * 0.25 + (e.constellationFlux ?? 0) * 0.32;
      return clampNum((0.04 + V * 0.16) * U * o * (W === 0 ? 1 : 0.8) * H, 0.008, 0.3);
    }),
    E = clampNum(
      r === "pressure"
        ? lerpNum(2.6, 11, d * 0.68 + c * 0.32)
        : r === "orbit"
          ? lerpNum(2.4, 7.2, i * 0.55 + l * 0.45)
          : lerpNum(2.8, 9, l * 0.58 + (1 - s) * 0.42),
      1.6,
      11
    ),
    F = ((e.constellationCentroidX ?? 0.5) - 0.5) * 0.42,
    L = clampNum(
      (r === "orbit"
        ? (p - 0.5) * (0.95 + i * 0.5)
        : r === "scanner"
          ? (p - 0.5) * 0.55
          : (p - 0.5) * 0.28) + F,
      -0.98,
      0.98
    ),
    B = clampNum(
      r === "pressure"
        ? (c * 0.08 +
            i * 0.04 +
            (e.constellationTension ?? 0) * 0.06 +
            (e.constellationFlux ?? 0) * 0.08) *
            o
        : r === "orbit"
          ? (i * 0.06 + (1 - l) * 0.03 + (e.constellationFlux ?? 0) * 0.08) * o
          : (w * 0.025 +
              (1 - l) * 0.03 +
              (e.constellationBrightness ?? 0.5) * 0.03 +
              (e.constellationFlux ?? 0) * 0.05) *
            o,
      0,
      0.2
    ),
    O = clampNum(
      r === "pressure"
        ? lerpNum(
            260,
            1900,
            c * 0.34 + e.rawReality * 0.22 + d * 0.2 + (e.constellationBrightness ?? 0.5) * 0.24
          )
        : lerpNum(
            360,
            2800,
            (1 - s) * 0.22 +
              e.maxEnergy * 0.16 +
              (1 - e.rawReality) * 0.08 +
              l * 0.22 +
              (e.constellationBrightness ?? 0.5) * 0.2 +
              (e.constellationFlux ?? 0) * 0.12
          ),
      220,
      3600
    ),
    T = clampNum(
      (0.035 + o * 0.12) *
        (0.5 +
          d * 0.14 +
          e.maxEnergy * 0.2 +
          (e.constellationTension ?? 0) * 0.16 +
          (e.constellationFlux ?? 0) * 0.12),
      0.015,
      0.26
    ),
    _ = clampNum(
      (0.045 + o * 0.16) *
        (0.46 +
          e.maxEnergy * 0.36 +
          (e.constellationTension ?? 0) * 0.12 +
          (e.constellationFlux ?? 0) * 0.16),
      0.015,
      0.34
    ),
    G = clampNum(
      0.03 + o * 0.1 + e.rawReality * 0.025 + (e.constellationBrightness ?? 0.5) * 0.03,
      0.015,
      0.18
    ),
    j = clampNum(0.04 + (1 - s) * 0.04 + o * 0.05 + (e.constellationTension ?? 0) * 0.03, 0.02, 0.22);
  return {
    baseHz: n,
    masterGain: _,
    bodyGain: T,
    carrierGain: G,
    subGain: j,
    overtoneRatios: x,
    overtoneGains: v,
    formantCenters: k,
    formantGains: I,
    formantQ: E,
    lowpassHz: O,
    pan: L,
    shimmer: B
  };
}
const RH = (e, t, n) => {
    const r = clampNum(t, 0, 1),
      a = clampNum(e.constellationFlux ?? 0, 0, 1),
      o = clampNum(e.constellationTension ?? e.tensionField ?? 0, 0, 1),
      i = clampNum(e.constellationBrightness ?? 0.5, 0, 1),
      s = clampNum(e.coherence ?? 0, 0, 1),
      l = clampNum((e.myceliumBallSpeed ?? 0) / 12, 0, 1),
      c = clampNum((1 - (e.layoutSpread ?? 0)) * 0.62 + (e.nearestNodeEnergy ?? 0) * 0.38, 0, 1),
      d = clampNum(e.constellationCentroidX ?? 0.5, 0, 1),
      p = clampNum(e.constellationCentroidY ?? 0.5, 0, 1),
      f = clampNum(Math.abs(d - 0.5) * 1.45 + Math.abs(p - 0.5) * 0.8, 0, 1),
      b = clampNum(l * (1 - s * 0.42) + a * 0.25, 0, 1),
      g = clampNum(n.roughness * 0.55 + o * 0.3 + a * 0.22 + (1 - s) * 0.16 + f * 0.12, 0, 1),
      y = clampNum(n.air * 0.58 + i * 0.26 + a * 0.16 + (1 - c) * 0.12, 0, 1);
    return {
      gateGlobal: clampNum(r * (0.72 + n.coupling * 0.28) + a * 0.14, 0, 1),
      gateBody: clampNum(r * 0.58 + a * 0.32 + o * 0.18, 0, 1),
      gateShimmer: clampNum(r * 0.34 + i * 0.38 + y * 0.22, 0, 1),
      motion: l,
      coherence: s,
      tension: o,
      brightness: i,
      density: c,
      asymmetry: f,
      drift: b,
      roughness: g,
      air: y
    };
  },
  Q4 = {
    rootLevel: 0.62,
    ballLevel: 0.34,
    nodeLevel: 0.78,
    ballToneLevel: 1,
    decay: 0.72,
    ballToneMode: "grid",
    webLevel: 0.7
  };
new Map(fc.map((e) => [e.label, e.ratio]));
const Gpe = (e, t, n) =>
  myzelRandomEffectAssignments(
    fc.map((r, a) => ({
      x: t * 0.1 + Math.random() * t * 0.8,
      y: n * 0.1 + Math.random() * n * 0.8,
      freq: e * r.ratio,
      energy: 0,
      label: r.label,
      ratio: r.ratio,
      tuningCents: 0,
      residentId: `resident-${a}-${Math.random().toString(36).slice(2, 7)}`,
      residentSystem: "ji",
      residentMode: "chromatic",
      residentStepIndex: a,
      residentMuted: !1,
      isCustomResident: !1
    }))
  );
const U4 = (e, t, n) => {
  let r = Number.isFinite(e) && e > 0 ? e : t;
  for (; r < t;) r *= 2;
  for (; r > n;) r /= 2;
  return clampNum(r, t, n);
};
const K4 = {
  modeRatioMul: [1, 1, 1, 1],
  modeGainMul: [1, 1, 1, 1],
  qMul: 1,
  exciterMul: 1,
  noiseMul: 1,
  pulseMul: 1,
  highpassMul: 1,
  lowpassMul: 1,
  preDriveMul: 1,
  postDriveMul: 1,
  masterMul: 1,
  groupBias: {}
};
const $4 = {
  metallic: {
    modeRatioMul: [1, 1.08, 1.26, 1.48],
    modeGainMul: [0.86, 1.02, 1.18, 1.26],
    qMul: 1.18,
    exciterMul: 0.95,
    noiseMul: 0.92,
    pulseMul: 1.08,
    highpassMul: 1.16,
    lowpassMul: 1.08,
    preDriveMul: 1.08,
    postDriveMul: 1.14,
    masterMul: 1,
    groupBias: { shimmer: 1.16, roughness: 1.12 }
  },
  vocal_choir: {
    modeRatioMul: [1, 1.18, 1.5, 2.06],
    modeGainMul: [0.82, 1.18, 1.14, 0.84],
    qMul: 1.12,
    exciterMul: 0.88,
    noiseMul: 0.82,
    pulseMul: 0.96,
    highpassMul: 0.96,
    lowpassMul: 0.92,
    preDriveMul: 0.94,
    postDriveMul: 1.02,
    masterMul: 1,
    groupBias: { formant: 1.22, shimmer: 1.06 }
  },
  reed_drone: {
    modeRatioMul: [1, 1.14, 1.78, 2.58],
    modeGainMul: [0.94, 1.02, 1.06, 0.84],
    qMul: 1.08,
    exciterMul: 0.96,
    noiseMul: 1.08,
    pulseMul: 1.04,
    highpassMul: 1.04,
    lowpassMul: 0.94,
    preDriveMul: 1.08,
    postDriveMul: 1.04,
    masterMul: 1,
    groupBias: { formant: 1.08, roughness: 1.1 }
  },
  pulse_matrix: {
    modeRatioMul: [1, 1.12, 1.62, 2.1],
    modeGainMul: [0.92, 1.04, 1.12, 1],
    qMul: 1.05,
    exciterMul: 1.15,
    noiseMul: 0.9,
    pulseMul: 1.22,
    highpassMul: 1.04,
    lowpassMul: 1.04,
    preDriveMul: 1.12,
    postDriveMul: 1.08,
    masterMul: 1.02,
    groupBias: { roughness: 1.08, shimmer: 1.06 }
  },
  glass_pipe: {
    modeRatioMul: [1, 1.34, 1.92, 2.6],
    modeGainMul: [0.56, 0.94, 1.22, 1.34],
    qMul: 1.34,
    exciterMul: 0.84,
    noiseMul: 0.74,
    pulseMul: 0.94,
    highpassMul: 1.3,
    lowpassMul: 1.22,
    preDriveMul: 0.9,
    postDriveMul: 1.12,
    masterMul: 0.98,
    groupBias: { fundamental: 0.84, formant: 1.1, shimmer: 1.24 }
  },
  membrane_bloom: {
    modeRatioMul: [1, 1.06, 1.32, 1.74],
    modeGainMul: [1.28, 1.02, 0.76, 0.52],
    qMul: 0.82,
    exciterMul: 1.22,
    noiseMul: 0.78,
    pulseMul: 0.9,
    highpassMul: 0.7,
    lowpassMul: 0.82,
    preDriveMul: 1.08,
    postDriveMul: 0.94,
    masterMul: 1.08,
    groupBias: { fundamental: 1.22, shimmer: 0.72, roughness: 0.82 }
  },
  bronze_reed: {
    modeRatioMul: [1, 1.18, 1.74, 2.48],
    modeGainMul: [0.88, 1.08, 1.02, 0.8],
    qMul: 1.14,
    exciterMul: 0.96,
    noiseMul: 1.12,
    pulseMul: 1.06,
    highpassMul: 1.06,
    lowpassMul: 0.96,
    preDriveMul: 1.12,
    postDriveMul: 1.08,
    masterMul: 1.02,
    groupBias: { formant: 1.1, roughness: 1.16 }
  },
  dust_bow: {
    modeRatioMul: [1, 1.26, 1.62, 2.14],
    modeGainMul: [0.92, 1.02, 1.08, 1],
    qMul: 1.02,
    exciterMul: 0.82,
    noiseMul: 1.26,
    pulseMul: 0.88,
    highpassMul: 1.08,
    lowpassMul: 0.92,
    preDriveMul: 0.98,
    postDriveMul: 1.04,
    masterMul: 1,
    groupBias: { fundamental: 0.9, shimmer: 1.18, roughness: 1.06 }
  },
  cello: {
    modeRatioMul: [1, 1.12, 1.52, 2.02],
    modeGainMul: [1.12, 1.02, 0.88, 0.68],
    qMul: 0.94,
    exciterMul: 1.02,
    noiseMul: 0.86,
    pulseMul: 0.94,
    highpassMul: 0.84,
    lowpassMul: 0.88,
    preDriveMul: 1.04,
    postDriveMul: 0.98,
    masterMul: 1.06,
    groupBias: { fundamental: 1.14, formant: 1.04 }
  },
  saxophon: {
    modeRatioMul: [1, 1.2, 1.68, 2.32],
    modeGainMul: [0.94, 1.1, 1.04, 0.82],
    qMul: 1.1,
    exciterMul: 1.02,
    noiseMul: 1.08,
    pulseMul: 1,
    highpassMul: 1.02,
    lowpassMul: 0.96,
    preDriveMul: 1.1,
    postDriveMul: 1.06,
    masterMul: 1.02,
    groupBias: { formant: 1.12, roughness: 1.08 }
  }
};
const Hpe = (e) => ({
  ...K4,
  ...($4[e] ?? {}),
  groupBias: { ...K4.groupBias, ...($4[e]?.groupBias ?? {}) }
});
const En = (e, t) => ({
  id: e,
  duration: t.duration ?? 0.22,
  attack: t.attack ?? 0.006,
  q: t.q ?? 3.5,
  highpassHz: t.highpassHz ?? 80,
  lowpassHz: t.lowpassHz ?? 2600,
  noiseGain: t.noiseGain ?? 0,
  bodyGain: t.bodyGain ?? 1,
  voices: t.voices ?? []
});
