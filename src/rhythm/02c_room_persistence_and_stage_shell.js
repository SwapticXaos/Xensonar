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
function __xenSaveRoomScroll(/** @type {string} */ rm, /** @type {number} */ y) {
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
    t = P.useCallback((/** @type {string} */ next) => {
      if (typeof next !== "function" && leaveGuard.current && leaveGuard.current(next) === false)
        return false;
      bootHopRef.current = null;
      if (typeof window < "u" && !restoringRef.current)
        __xenSaveRoomScroll(roomRef.current, window.scrollY || 0);
      rawSetRoom(next);
      return true;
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
    recordingTake: ime(e.recordingTake)
  };
}
function ume(e) {
  const t = cme(e),
    { nParamsUI: n, updateNParams: r, ...a } = t.grooveBass;
  return { ...t.parallelEffects, ...a, ...t.recordingTake };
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
    viewportScene: { ...r.xenpolarScene, ...r.spectralForgeEntryScene }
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
      spectralForgeEntryScene: yme(r.spectralForgeEntryUploadState)
    }
  });
}
function vme(/** @type {string} */ e) {
  return e === "root-follow"
    ? "Root-Follow-Loop"
    : e === "particle-classic"
      ? "Particle Mute Pattern"
      : e === "keyboard-extension"
        ? "Keyboard Extension"
        : "Material Track";
}
function Ame(/** @type {Xen.Props<'nParamsUI'>} */ {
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
function wme(/** @type {Xen.Props<'nParamsUI'>} */ { exportedDrumConfigs: e, nParamsUI: t }) {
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
function kme(/** @type {Xen.Props<'nexusRefs'>} */ e) {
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
function Fme(/** @type {Xen.Props<'updateNParams' | 'nexusRefs'>} */ e) {
  const { updateNParams: t, commitResonanceCursorY: n, nexusRefs: r, ...a } = e;
  return a;
}
function Tme({ state: e, gridAndTuning: t, trafficRefs: n, toneActions: r, myzelInstallation: a }) {
  return { ...e, ...t, ...n, ...r, ...a };
}
function Gme(e) {
  return "drumPatterns" in e && "drumKits" in e && "bassPatterns" in e && "bassPreviewContext" in e;
}
function Hme(e) {
  return Gme(e) ? e : Ime(e);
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
  resonanceControl: r,
  particleSystem: a
}) {
  return {
    materialTrackPanelProps: Hme(e),
    resonanceControlRuntimeProps: Fme(Xme(r)),
    particleSystemRuntimeProps: Kme(a)
  };
}
function epe({ room: e, setRoom: xsSetRoom, resonanceScreen: t, roomScenes: n }) {
  return aue({ ...t, room: e, ...n, setRoom: xsSetRoom });
}
function npe({ selection: e, particlePresets: t, agentActions: n }) {
  return { selection: e, presetCatalogSource: { particlePresets: t }, agentActions: n };
}
function rpe({
  materialTrack: e,
  resonanceControl: r,
  particleSystem: a
}) {
  return {
    materialTrack: e,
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
  spe = (/** @type {BaseAudioContext} */ e) => {
    const t = e.createBuffer(1, Math.max(1, e.sampleRate), e.sampleRate),
      n = t.getChannelData(0);
    for (let r = 0; r < n.length; r += 1) n[r] = Math.random() * 2 - 1;
    return t;
  };
function lpe(/** @type {BaseAudioContext} */ e, /** @type {Xen.LiveGraph} */ t, n, /** @type {AudioBuffer | null} */ r) {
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
const dpe = () => {
    const t = new Float32Array(1024);
    for (let n = 0; n < 1024; n += 1) {
      const r = (n / 1023) * 2 - 1;
      t[n] = Math.tanh(Math.sin(r * Math.PI * 2.1) * 1.45 + r * 0.58) * 0.92;
    }
    return t;
  },
  mpe = () => ({ relationEnergy: 0, interference: 0, sparkle: 0 });
function hpe(/** @type {BaseAudioContext} */ e, /** @type {Xen.LiveGraph} */ t, n) {
  if (t._topologicalResonator) return t._topologicalResonator;
  if (!e || !n || typeof n.connect != "function") return null;
  /** @type {{ osc: OscillatorNode; gain: GainNode; fmSends: GainNode[] }[]} */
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
function gpe(/** @type {AudioContext} */ e, /** @type {Xen.LiveGraph} */ t, n, /** @type {AudioBuffer | null} */ r) {
  return { semantic: lpe(e, t, n, r), topological: hpe(e, t, n) };
}
const ype = () => ({ tension: 0, rawTension: 0, voidPressure: 0, splash: 0 });
function Spe(/** @type {Xen.LiveGraph} */ e, t, n, r, a) {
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
function __xenRetireMyzelNodes(/** @type {AudioContext} */ ctx, nodes, masters = [], seconds = 0.16) {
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
function __xenParkLegacyMyzel(ctx, /** @type {Xen.LiveGraph} */ refs) {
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
function Ape(/** @type {Xen.Props<'nexusRefs' | 'nParamsUI'>} */ e) {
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
const eS = (/** @type {string} */ e) => {
    if (!e) return null;
    if (e.toLowerCase() === "root") return 1;
    const t = e.match(/(\d+)\/(\d+)/);
    if (!t) return null;
    const n = Number(t[1]),
      r = Number(t[2]);
    return !Number.isFinite(n) || !Number.isFinite(r) || r === 0 ? null : n / r;
  },
  xpe = (/** @type {import('../ts/live/liveState').OvertoneMix | undefined | null} */ e) =>
    Object.entries(e ?? {})
      .map(([t, n]) => ({ label: t, ratio: eS(t), amount: clampNum(n ?? 0, 0, 1) }))
      .filter((t) => t.ratio !== null && t.amount > 0.01)
      .sort((t, n) => n.amount - t.amount)
      .slice(0, 3),
  Mpe = (/** @type {string} */ e, t) => {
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
function Fpe(/** @type {Xen.Props<'nParamsUI'>} */ e) {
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
      const g = (/** @type {boolean} */ A) => {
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
  Ope = (/** @type {import('../ts/runtime/react').SetState<import('../ts/nodal/nodalDeviceMatrix').NodalDeviceMatrix>} */ e) => {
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
  };
// TS-MOD-33: mycelium snapshot, drone modulation and Myzel layer -> src/ts/runtime/myceliumVoices.ts
const {
  emptyMyceliumSnapshot: Fd,
  deriveDroneModulation: IT,
  deriveMyceliumLayer: ET
} = __XenTs_myceliumVoices;
const Q4 = {
    rootLevel: 0.62,
    ballLevel: 0.34,
    nodeLevel: 0.78,
    ballToneLevel: 1,
    decay: 0.72,
    ballToneMode: "grid",
    webLevel: 0.7
  };
new Map(fc.map((e) => [e.label, e.ratio]));
const Gpe = (/** @type {number} */ e, t, n) =>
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
