/**
 * Live Room — Workspace State, Microtonal Keyboard Input & Hotkey Router
 *
 * Part of js-010-main-bundle. Owns computer/hardware keyboard pitch mapping,
 * momentary hold actions, grid navigation hotkeys, and playfield gesture routing.
 * Drum step probability & scheduling continue in 04b_drum_step_probability_and_scheduler.js.
 */

/* F3.56.50: Last selected live Drum/Bass setup, including kit/lane settings and active flags.
   Stored separately from the rhythm rack FX's existing localStorage snapshot. */
/* F3.56.51: one restart-resilient scratchpad per instrument, NOT an automatically saved preset.
   Rhythm settings remain in F350; only the edited musical figures live in this store. */
const __f351DraftStorageKey = "xensonar:main:rhythm-scratchpad:v1";
const __f351BassScratchId = "xensonar-bass-live-scratch-v1";
function __f351ReadWorkspace() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(__f351DraftStorageKey);
    if (!raw || raw.length > 524288) return {};
    const data = JSON.parse(raw);
    return data && data.version === 1 && typeof data === "object" && !Array.isArray(data)
      ? data
      : {};
  } catch {
    return {};
  }
}
function __f351SaveDraft(/** @type {string} */ which, value) {
  if (__f351PreviewActive || typeof window === "undefined" || !["drum", "bass"].includes(which))
    return;
  if (which === "drum") {
    __XenDrumSessionWorkspace.noteDraftChanged();
    return;
  }
  try {
    const current = __f351ReadWorkspace();
    const next = {
      version: 1,
      drum: which === "drum" ? (value ?? null) : (current.drum ?? null),
      bass: which === "bass" ? (value ?? null) : (current.bass ?? null)
    };
    const raw = JSON.stringify(next);
    if (raw.length <= 524288) window.localStorage.setItem(__f351DraftStorageKey, raw);
  } catch {}
}
function __f351DrumSource(/** @type {import('../ts/live/drumMachine').DrumSelection | null} */ snapshot) {
  if (!snapshot) return "";
  return JSON.stringify([
    snapshot.mode || "preset",
    snapshot.pattern || "",
    snapshot.configId || ""
  ]);
}
function __f351CleanDrumDraft(input) {
  if (!input || typeof input !== "object" || !input.grid) return null;
  try {
    const grid = im(input.grid);
    if (!grid || !Array.isArray(grid.laneOrder) || !grid.stepCount || grid.stepCount > 2048)
      return null; /* LONG-BARS-02: 64 bars x 32 segments (was 768: a 64-bar draft was dropped) */
    return {
      grid,
      kit: typeof input.kit === "string" ? input.kit : "standard",
      laneKitOverrides: JSON.parse(JSON.stringify(input.laneKitOverrides || {})),
      laneSettings: JSON.parse(JSON.stringify(input.laneSettings || {})),
      __xenNewPatternDraft: input.__xenNewPatternDraft === true
    };
  } catch {
    return null;
  }
}
let __f351BassDraft = (function () {
  const record = __f351ReadWorkspace().bass;
  if (!record || record.id !== __f351BassScratchId || !record.source || !record.clip) return null;
  try {
    const clip = Pr(record.clip);
    return clip?.id === __f351BassScratchId
      ? { id: __f351BassScratchId, source: record.source, clip }
      : null;
  } catch {
    return null;
  }
})();
/* BASS-DRAG-01: dragging a bass block calls __f351CommitBass on every pointer move. UI (warm) follows
 * every move via its own light event; the audio clip player (hot) is told at most every 150 ms and the
 * draft is persisted (cold) at most every 400 ms. A non-gesture commit (pointer up, history step, menu
 * action) flushes both at once. */
const __f351BassUiEvent = "xensonar:bass-draft-ui";
let __f351BassAudioTimer = 0,
  __f351BassAudioAt = -1e9,
  __f351BassSaveTimer = 0;
function __f351BassPublish(/** @type {boolean} */ gesture) {
  if (!gesture || typeof window === "undefined") {
    clearTimeout(__f351BassAudioTimer);
    clearTimeout(__f351BassSaveTimer);
    __f351BassAudioTimer = __f351BassSaveTimer = 0;
    __f351SaveDraft("bass", __f351BassDraft);
    __f351BassAudioAt = performance.now();
    kce();
    return;
  }
  window.dispatchEvent(new Event(__f351BassUiEvent));
  if (!__f351BassSaveTimer)
    __f351BassSaveTimer = setTimeout(() => {
      __f351BassSaveTimer = 0;
      __f351SaveDraft("bass", __f351BassDraft);
    }, 400);
  if (!__f351BassAudioTimer)
    __f351BassAudioTimer = setTimeout(
      () => {
        __f351BassAudioTimer = 0;
        __f351BassAudioAt = performance.now();
        kce();
      },
      Math.max(0, 150 - (performance.now() - __f351BassAudioAt))
    );
}
if (typeof window !== "undefined")
  window.addEventListener("pagehide", () => {
    if (__f351BassSaveTimer) {
      clearTimeout(__f351BassSaveTimer);
      __f351BassSaveTimer = 0;
      __f351SaveDraft("bass", __f351BassDraft);
    }
  });
/* BASS-VOICE-COALESCE-01: bass voice sliders change params on every move; each change made the clip
 * player cancel and re-render all prepared bass steps. New steps read the live params anyway, so the
 * refresh of already prepared steps is coalesced to at most every 150 ms (last value always delivered). */
let __xenBassParamsTimer = 0,
  __xenBassParamsAt = -1e9;
function __xenBassParamsNotify() {
  if (typeof window === "undefined" || __xenBassParamsTimer) return;
  __xenBassParamsTimer = setTimeout(
    () => {
      __xenBassParamsTimer = 0;
      __xenBassParamsAt = performance.now();
      window.dispatchEvent(new Event(__f48BassParamsEvent));
    },
    Math.max(0, 150 - (performance.now() - __xenBassParamsAt))
  );
}
function __f351CommitBass(clip, /** @type {Xen.LiveParams | null | undefined} */ params, update, gesture = false) {
  if (!clip || typeof clip !== "object") return null;
  const source =
    __f351BassDraft?.source ||
    (params?.bassPatternMode === "clip" && params.bassClipId !== __f351BassScratchId
      ? "clip:" + params.bassClipId
      : "preset:" + (params?.bassPattern || "offbeat"));
  let next;
  try {
    next = Pr({
      ...clip,
      id: __f351BassScratchId,
      name: clip.name || "Bass Draft",
      generatorMeta: { ...(clip.generatorMeta || {}), kind: "manual" }
    });
  } catch {
    return null;
  }
  /* BASS-DAW-02: editing always hands ownership from any frozen session clip snapshot to the live scratchpad draft. */
  if (typeof __xenBassSessionClipInstall === "function") __xenBassSessionClipInstall(null, null);
  __f351BassDraft = { id: __f351BassScratchId, source, clip: next };
  if (params?.bassPatternMode !== "clip" || params.bassClipId !== __f351BassScratchId)
    update?.({ bassPatternMode: "clip", bassClipId: __f351BassScratchId });
  // Same library-update event refreshes not-yet-started steps, never restarts the clock.
  __f351BassPublish(gesture);
  return next;
}
function __f351ClearBassDraft() {
  __f351BassDraft = null;
  __f351SaveDraft("bass", null);
  kce();
}
const __f350RhythmStorageKey = "xensonar:main:drum-bass-memory:v1";
function __f350IsRhythmKey(/** @type {string} */ key) {
  return __XenTs_workspaceAndTransport.isRhythmStorageKey(key);
}
function __f350RhythmSnapshot(params) {
  return __XenTs_workspaceAndTransport.extractRhythmSnapshot(params);
}
function __f350RestoreRhythm(defaults) {
  if (typeof window === "undefined") return defaults;
  let /** @type {string | null} */ raw = null;
  try {
    raw = window.localStorage.getItem(__f350RhythmStorageKey);
  } catch {
    return defaults;
  }
  return __XenTs_workspaceAndTransport.sanitizeRestoredRhythmPatch({
    rawJson: raw,
    defaults,
    bassScratchId: __f351BassScratchId,
    hasValidBassScratchDraft: !!(__f351BassDraft && __f351BassDraft.clip?.id === __f351BassScratchId)
  });
}
function __f350PersistRhythmNow(params) {
  if (__f351PreviewActive) return;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      __f350RhythmStorageKey,
      JSON.stringify({ version: 1, params: __f350RhythmSnapshot(params) })
    );
  } catch {}
}
const __f350PersistRhythm = __xenCreateControlPersistence(__f350PersistRhythmNow, [
  "bassVolume",
  "drumVolume",
  "drumPan",
  "materialLoopVolume",
  "rootFollowLoopVolume"
]);
const tR = "xensonar-root-follow-loop-ui-v1",
  z9 = (e) => (typeof window > "u" ? null : window.localStorage),
  Q2e = (e) => {
    const t = z9();
    if (!t) return {};
    try {
      const n = t.getItem(tR);
      if (!n) return {};
      const r = JSON.parse(n),
        a = {
          active: typeof r.rootFollowLoopActive == "boolean" ? r.rootFollowLoopActive : !1,
          id: typeof r.rootFollowLoopId == "string" ? r.rootFollowLoopId : "",
          timeMode: aE(r.rootFollowLoopTimeMode) ? r.rootFollowLoopTimeMode : "normal",
          volume: N9(r.rootFollowLoopVolume),
          granulationMode: rx(r.rootFollowLoopGranulationMode)
            ? r.rootFollowLoopGranulationMode
            : "flowing",
          granularSettings: Jr(
            r.rootFollowGranularSettings,
            rx(r.rootFollowLoopGranulationMode) ? r.rootFollowLoopGranulationMode : "flowing"
          ),
          impulsRasterEvery: readStepCount(r.rootFollowImpulsRasterEvery),
          impulsRasterCycleDiv: readStepCount(r.rootFollowImpulsRasterCycleDiv),
          impulsRasterClockMode: readRasterClockMode(r.rootFollowImpulsRasterClockMode),
          impulsRasterPattern: readRasterPattern(
            r.rootFollowImpulsRasterPattern,
            r.rootFollowImpulsRasterEvery,
            r.rootFollowImpulsRasterEvery
          )
        },
        o = {};
      return (
        typeof r.rootFollowLoopActive == "boolean" && (o.rootFollowLoopActive = a.active),
        typeof r.rootFollowLoopId == "string" && (o.rootFollowLoopId = a.id),
        aE(r.rootFollowLoopTimeMode) && (o.rootFollowLoopTimeMode = a.timeMode),
        typeof r.rootFollowLoopVolume == "number" &&
          Number.isFinite(r.rootFollowLoopVolume) &&
          (o.rootFollowLoopVolume = a.volume),
        rx(r.rootFollowLoopGranulationMode) &&
          (o.rootFollowLoopGranulationMode = a.granulationMode),
        r.rootFollowGranularSettings &&
          typeof r.rootFollowGranularSettings == "object" &&
          (o.rootFollowGranularSettings = a.granularSettings),
        typeof r.rootFollowImpulsRasterEvery == "number" &&
          Number.isFinite(r.rootFollowImpulsRasterEvery) &&
          (o.rootFollowImpulsRasterEvery = a.impulsRasterEvery),
        typeof r.rootFollowImpulsRasterCycleDiv == "number" &&
          Number.isFinite(r.rootFollowImpulsRasterCycleDiv) &&
          (o.rootFollowImpulsRasterCycleDiv = a.impulsRasterCycleDiv),
        (r.rootFollowImpulsRasterClockMode === "fragment-compress" ||
          r.rootFollowImpulsRasterClockMode === "mute-pattern") &&
          (o.rootFollowImpulsRasterClockMode = a.impulsRasterClockMode),
        Array.isArray(r.rootFollowImpulsRasterPattern) &&
          (o.rootFollowImpulsRasterPattern = a.impulsRasterPattern),
        o
      );
    } catch {
      return {};
    }
  },
  U2e = (e) => l2e(s2e(e)),
  K2e = __xenCreateControlPersistence(
    (e) => {
      if (__f351PreviewActive) return;
      const n = z9();
      if (n)
        try {
          n.setItem(tR, JSON.stringify(U2e(e)));
        } catch {}
    },
    ["rootFollowLoopVolume"]
  ),
  /** Owner of the live parameters: the ref for the audio code, the state for React, and the one way to change both. */
  $2e = () => {
    const e = P.useRef(/** @type {Record<string, import('../ts/live/liveState').OvertoneMix>} */ (/** @type {any} */ (null)));
    if (e.current === null) e.current = pj(QJ);
    const t = P.useRef(/** @type {Xen.LiveParams} */ (/** @type {any} */ (null)));
    if (t.current === null)
      t.current = __f350RestoreRhythm({ ...u2e(e.current), ...__xenDronePersist.load() });
    const [n, r] = P.useState(t.current);
    (P.useEffect(() => {
      nZ(n.gridBase);
    }, [n.gridBase]),
      P.useEffect(() => {
        try {
          window.localStorage.setItem(EL, n.particleSampleProfileMode ?? "current_db_v2");
        } catch {}
      }, [n.particleSampleProfileMode]),
      P.useEffect(() => {
        const o = Q2e();
        Object.keys(o).length !== 0 && (Object.assign(t.current, o), r({ ...t.current }));
      }, []),
      P.useEffect(() => {
        __f350PersistRhythm(n);
      }, [n]),
      P.useEffect(() => {
        K2e(n);
      }, [
        n.rootFollowLoopActive,
        n.rootFollowLoopId,
        n.rootFollowLoopTimeMode,
        n.rootFollowLoopVolume,
        n.rootFollowLoopGranulationMode,
        n.rootFollowGranularSettings,
        n.rootFollowImpulsRasterEvery,
        n.rootFollowImpulsRasterCycleDiv,
        n.rootFollowImpulsRasterClockMode,
        n.rootFollowImpulsRasterPattern
      ]));
    const a = P.useCallback((/** @type {Partial<Xen.LiveParams>} */ o) => {
      // Ω1-D: source selection revision belongs to the stable mutable runtime ref,
      // not to serialized/UI rhythm state. Increment at mutation, never at note-on.
      if (Object.hasOwn(o, "particlePreset") && o.particlePreset !== t.current.particlePreset) {
        if (!Object.hasOwn(t.current, "__xenParticleSourceRevision"))
          Object.defineProperty(t.current, "__xenParticleSourceRevision", {
            value: 0,
            writable: true,
            configurable: true
          });
        /** @type {{ __xenParticleSourceRevision: number }} */ (t.current).__xenParticleSourceRevision += 1;
      }
      (Object.assign(t.current, d2e(t.current, o)),
        Object.keys(o).some((key) => Object.hasOwn(__f48RackDefaults, key)) &&
          __f48PatchRack(t.current),
        Object.keys(o).some((key) => key.startsWith("bass")) && __xenBassParamsNotify(),
        __xenNParamsPublish(t, r, o));
    }, []);
    return {
      initialOvertonesByPreset: e,
      nexusParamsRef: t,
      nParamsUI: n,
      updateNParams: a,
      rootFollowUiStorageKey: tR
    };
  },
  ax = __XenTs_workspaceAndTransport.WAVE_QUEUE_CAPS,
  j9 = ({ waveRadius, baseWaveMaxRadius, clampValue }) =>
    __XenTs_workspaceAndTransport.computeWaveMaxRadius(waveRadius, baseWaveMaxRadius, clampValue),
  H9 = (/** @type {{ refs: Xen.LiveGraph; [detail: string]: any }} */ {
    refs,
    waveRadius,
    waveDecay,
    baseWaveMaxRadius,
    clampValue,
    direction,
    cursorAtEvent
  }) => {
    const x = cursorAtEvent?.x ?? refs.cursorX;
    const y = cursorAtEvent?.y ?? refs.cursorY;
    if (refs.ripples.length >= ax.ripples) {
      return { cursorX: x, cursorY: y, isSector: false, direction };
    }
    const maxRadius = j9({ waveRadius, baseWaveMaxRadius, clampValue });
    refs.ripples.push(
      __XenTs_workspaceAndTransport.createLiveWaveRecord(
        x,
        y,
        maxRadius,
        waveDecay,
        direction,
        clockMs()
      )
    );
    return { cursorX: x, cursorY: y, isSector: false, direction };
  },
  X2e = (/** @type {{ refs: Xen.LiveGraph; [detail: string]: any }} */ {
    refs,
    waveRadius,
    waveDecay,
    baseWaveMaxRadius,
    clampValue,
    direction,
    maxSectorPulses = ax.sectorPulses
  }) => {
    const cap = __XenTs_workspaceAndTransport.resolveSectorPulseCap(maxSectorPulses);
    if (refs.sectorPulses.length >= cap) {
      return { cursorX: refs.cursorX, cursorY: refs.cursorY, isSector: true, direction, capped: true };
    }
    const maxRadius = j9({ waveRadius, baseWaveMaxRadius, clampValue });
    refs.sectorPulses.push(
      __XenTs_workspaceAndTransport.createLiveWaveRecord(
        refs.cursorX,
        refs.cursorY,
        maxRadius,
        waveDecay,
        direction,
        clockMs()
      )
    );
    return { cursorX: refs.cursorX, cursorY: refs.cursorY, isSector: true, direction, capped: false };
  },
  V9 = (stage, launch) => (
    stage.markWaveLaunch(),
    stage.playWaveStartSound(stage.freqFromY(launch.cursorY), launch.isSector, {
      waveLaunchX: launch.cursorX
    }),
    launch
  );
function Y2e(e, t, cursorAtEvent) {
  if (!e.nexusActive) return null;
  const n = H9({
    refs: e.refs,
    waveRadius: e.params.waveRadius,
    waveDecay: e.params.waveDecay,
    baseWaveMaxRadius: e.baseWaveMaxRadius,
    clampValue: e.clampValue,
    direction: t,
    cursorAtEvent
  });
  return V9(e, n);
}
function J2e(e, t) {
  if (!e.nexusActive) return null;
  const n = X2e({
    refs: e.refs,
    waveRadius: e.params.waveRadius,
    waveDecay: e.params.waveDecay,
    baseWaveMaxRadius: e.baseWaveMaxRadius,
    clampValue: e.clampValue,
    direction: t
  });
  if (n.capped) return n;
  return V9(e, n);
}
const Z2e = { CUT_UPLOAD: __XenTs_workspaceAndTransport.CUT_UPLOAD_ORIGIN },
  eke = { MATERIAL_INTAKE_GATEWAY: __XenTs_workspaceAndTransport.MATERIAL_INTAKE_GATEWAY_TARGET },
  FL = Z2e.CUT_UPLOAD,
  wp = eke.MATERIAL_INTAKE_GATEWAY;
function tke(sequence, createdAt = Date.now()) {
  return __XenTs_workspaceAndTransport.createCutUploadScrollIntent(sequence, createdAt);
}
function nke(intent) {
  return __XenTs_workspaceAndTransport.isCutUploadScrollIntent(intent);
}
function dy(/** @type {import('../ts/forge/labState').EntryScrollIntent | null} */ intent) {
  return __XenTs_workspaceAndTransport.isCutUploadScrollIntent(intent);
}
function rke({
  spectralForgeCutUploadRafIdsRef: e,
  spectralForgeCutUploadSequenceRef: t,
  setSpectralForgeExternalAudioFile: n,
  setSpectralForgeExternalAudioOrigin: r,
  setSpectralForgeEntryScrollIntent: a,
  setRoom: o
}) {
  P.useEffect(() => {
    const i = () => {
        (e.current.forEach((c) => window.cancelAnimationFrame(c)), (e.current = []));
      },
      s = (c) => {
        const d = t.current + 1;
        ((t.current = d), i(), n(null), r(null), a(null));
        try {
          CT("experimental");
        } catch {}
        o("L3LAB");
        const p = window.requestAnimationFrame(() => {
          const f = window.requestAnimationFrame(() => {
            ((e.current = e.current.filter((b) => b !== p && b !== f)),
              t.current === d && (r(FL), a(tke(d)), n(c)));
          });
          e.current.push(f);
        });
        e.current.push(p);
      },
      l = Xd("spectralForgeAudioCutUpload", (c) => {
        const d = c?.file ?? null;
        d && s(d);
      }),
      field = () => {
        t.current++;
        i();
        n(null);
        r(null);
        a(null);
        try {
          CT("experimental");
        } catch {}
        o("L3LAB");
      };
    window.addEventListener("xensonar:meta-edit-forge-field-open", field);
    return () => {
      i();
      l();
      window.removeEventListener("xensonar:meta-edit-forge-field-open", field);
    };
  }, [o, a, n, r, e, t]);
}
function H1(e, t, n) {
  return { ...e, [t]: { ...e[t], ...n } };
}
function ake() {
  const [e, t] = P.useState(!1),
    [n, r] = P.useState(8),
    [a, o] = P.useState(() => FSe()),
    [i, s] = P.useState(null),
    l = (q, K) => {
      o((Y) => H1(Y, q, K));
    },
    [c, d] = P.useState(!1),
    [p, f] = P.useState(0.42),
    [b, g] = P.useState(() => TSe()),
    [y, x] = P.useState(() => LSe()),
    A = (q, K) => {
      g((Y) => H1(Y, q, K));
    },
    [M, v] = P.useState(!1),
    [w, R] = P.useState(() => BSe()),
    [k, I] = P.useState(() => DSe()),
    E = (q, K) => {
      I((Y) => H1(Y, q, K));
    },
    [F, L] = P.useState(!1),
    [B, O] = P.useState(() => NSe()),
    [T, _] = P.useState(null),
    G = (q, K) => {
      O((Y) => H1(Y, q, K));
    },
    j = P.useRef(OSe()),
    N = P.useRef(_Se()),
    W = P.useCallback((q) => {
      ((j.current = q), Eie(q));
    }, []),
    V = P.useCallback((q) => {
      ((N.current = q), Fie(q));
    }, []),
    U = j.current,
    H = N.current;
  return {
    collectiveMemoryEnabled: e,
    setCollectiveMemoryEnabled: t,
    collectiveMemoryWindow: n,
    setCollectiveMemoryWindow: r,
    collectiveMemoryUi: a,
    setCollectiveMemoryUi: o,
    collectiveMemoryMonitor: i,
    setCollectiveMemoryMonitor: s,
    updateCollectiveMemoryUi: l,
    psychedelicSpiralEnabled: c,
    setPsychedelicSpiralEnabled: d,
    psychedelicSpiralFollow: p,
    setPsychedelicSpiralFollow: f,
    psychedelicSpiralUi: b,
    setPsychedelicSpiralUi: g,
    psychedelicSpiralMonitor: y,
    setPsychedelicSpiralMonitor: x,
    updatePsychedelicSpiralSource: A,
    enterHoldPsyFxEnabled: M,
    setEnterHoldPsyFxEnabled: v,
    enterHoldPsyFxUi: w,
    setEnterHoldPsyFxUi: R,
    transientDriveUi: k,
    setTransientDriveUi: I,
    updateTransientDriveSource: E,
    schwarmEnabled: F,
    setSchwarmEnabled: L,
    schwarmUi: B,
    setSchwarmUi: O,
    schwarmMonitor: T,
    setSchwarmMonitor: _,
    updateSchwarmSource: G,
    controlPerfMonitor: U,
    setControlPerfMonitor: W,
    transientRuntimeMonitor: H,
    setTransientRuntimeMonitor: V
  };
}
function rS(/** @type {string} */ system, /** @type {string} */ requestedMode) {
  return __XenTs_workspaceAndTransport.resolveSupportedMode(Ka(system), requestedMode);
}
function ike(/** @type {string} */ particleSystem, /** @type {string} */ requestedMode) {
  const nodes = lw(particleSystem),
    resolvedMode = rS(particleSystem, requestedMode),
    nextEnabled = MF(particleSystem, resolvedMode),
    nextVolumes = nodes.map(() => 1);
  return {
    nodes,
    resolvedMode,
    nextEnabled,
    nextVolumes,
    nexusPatch: {
      particleSystem,
      churchMode: resolvedMode,
      agentEnabled: nextEnabled,
      agentVolumes: nextVolumes
    }
  };
}
function ske(/** @type {string} */ particleSystem, requestedMode) {
  const resolvedMode = rS(particleSystem, requestedMode),
    nextEnabled = Au(resolvedMode, particleSystem);
  return {
    resolvedMode,
    nextEnabled,
    nexusPatch: { churchMode: resolvedMode, agentEnabled: nextEnabled }
  };
}
function lke(/** @type {string} */ gridTuning, /** @type {string} */ requestedMode) {
  const resolvedMode = rS(gridTuning, requestedMode),
    enabledFlags = Au(resolvedMode, gridTuning),
    stepCount = Zd(gridTuning),
    nextMutes = __XenTs_workspaceAndTransport.buildGridModeMuteIndices(enabledFlags, stepCount);
  return {
    resolvedMode,
    nextMutes,
    nexusPatch: { gridMode: resolvedMode, manualGridMutedSteps: nextMutes }
  };
}
function gke() {
  const [activeOvertoneMixer, setActiveOvertoneMixer] = P.useState("drone");
  return { activeOvertoneMixer, setActiveOvertoneMixer };
}
function xke() {
  const e = P.useRef(/** @type {number | null} */ (null));
  e.current === null && (e.current = Qa(ir / 2));
  const t = P.useRef(e.current),
    n = P.useRef(0),
    r = P.useRef({ x: vr / 2, y: ir / 2 }),
    a = P.useRef("auto"),
    o = P.useCallback((i) => {
      const s = typeof i == "function" ? i(t.current) : i;
      Number.isFinite(s) && ((t.current = s), Toe(s));
    }, []);
  return {
    cursorHudHz: t.current,
    setCursorHudHz: o,
    cursorHudHzRef: t,
    cursorHudLastUpdateRef: n,
    focusCursorRef: r,
    focusCursorLastInputRef: a
  };
}
function Mke() {
  const e = P.useRef(null),
    t = P.useRef({ left: !1, right: !1, up: !1, down: !1 }),
    n = P.useRef(0),
    r = P.useRef(1);
  return P.useMemo(
    () => ({ nexusCanvasRef: e, nexusArrowRef: t, waveLaunchAtRef: n, waveImpactDecayRef: r }),
    []
  );
}
function wke() {
  const e = P.useRef(null),
    t = P.useRef(null),
    n = P.useRef(null),
    r = P.useRef(null),
    a = P.useRef(null),
    o = P.useRef(null),
    i = P.useRef(null),
    s = P.useRef(null),
    l = P.useRef(null),
    c = P.useRef(null),
    d = P.useRef({ pre_fx: null, post_fx: null, monitor: null }),
    p = P.useRef(null),
    f = P.useRef(null),
    b = P.useRef(null),
    g = P.useRef(null),
    y = P.useRef(null),
    x = P.useRef(null),
    A = P.useRef(null),
    M = P.useRef(new Set()),
    v = P.useMemo(
      () => ({
        finalMixBusRef: e,
        drumMixBusRef: t,
        masterMixBusRef: n,
        finalLimiterRef: r,
        finalClipperRef: a,
        finalOutputTrimRef: o,
        finalMixAnalyserRef: i,
        preFxTapAnalyserRef: s,
        postFxTapAnalyserRef: l,
        monitorTapAnalyserRef: c,
        audioTapScratchRef: d,
        liveMasteringRef: p,
        noDrumRecordClipperRef: f,
        noDrumRecordLimiterRef: b,
        noDrumRecordOutputRef: g,
        recordingDestinationWithDrumsRef: y,
        recordingDestinationWithoutDrumsRef: x,
        externalGameRecordingBusRef: A,
        externalGameRecordingBusConnectionTargetsRef: M
      }),
      []
    );
  __XenLCR1A.bind(v);
  return { ...v, liveMasterBusRuntimeRefs: v };
}
function gk() {
  return { pendingIntents: [], latestDecisions: [], latestTapSnapshots: [] };
}
const Rke = () => ({ main: 0, drone: 0, rhythm: 0, space: 0, density: 0, trim: 0.92 }); // Control telemetry is data, independent of the app's React render cycle.
// A view may subscribe to its channel without rebuilding the instrument owner.
function __createLiveControlSnapshot(initial) {
  let snapshot = initial;
  const listeners = new Set();
  return Object.freeze({
    getSnapshot: () => snapshot,
    hasSubscribers: () => listeners.size > 0,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    publish(update) {
      const next = typeof update === "function" ? update(snapshot) : update;
      if (Object.is(snapshot, next)) return;
      snapshot = next;
      for (const listener of listeners)
        try {
          listener();
        } catch (error) {
          console.warn("[Live control] Snapshot observer failed", error);
        }
    }
  });
}
function __useLiveControlSnapshot(create) {
  const owner = P.useRef(null);
  if (owner.current === null) owner.current = __createLiveControlSnapshot(create());
  return owner.current;
}
function Cke() {
  const [e, t] = P.useState(!1),
    [n, r] = P.useState(0.68),
    [a, o] = P.useState(0.54),
    [i, s] = P.useState(0.48),
    [l, c] = P.useState(() => Rke()),
    d = __useLiveControlSnapshot(gk),
    p = d.publish,
    f = P.useRef(gk()),
    b = __useLiveControlSnapshot(() => vj(gk())),
    g = b.publish;
  return {
    liveMasteringEnabled: e,
    setLiveMasteringEnabled: t,
    liveMasteringStrength: n,
    setLiveMasteringStrength: r,
    liveMasteringGlue: a,
    setLiveMasteringGlue: o,
    liveMasteringAir: i,
    setLiveMasteringAir: s,
    liveMasterMonitor: l,
    setLiveMasterMonitor: c,
    get audioEventIntakeMonitor() {
      return d.getSnapshot();
    },
    audioEventIntakeMonitorChannel: d,
    setAudioEventIntakeMonitor: p,
    audioEventIntakeMonitorRef: f,
    get audioTapMonitor() {
      return b.getSnapshot();
    },
    audioTapMonitorChannel: b,
    setAudioTapMonitor: g
  };
}
function kke() {
  const e = wke(),
    t = Cke();
  return /** @type {typeof e & typeof t} */ (Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)));
}

const yk = () => ({ drone: null, particles: null, waves: null, myzel: null }),
  zke = () => ({ drone: null, particles: null, waves: null, myzel: null });
function jke() {
  const e = P.useRef(null),
    t = P.useRef([]),
    n = P.useRef(8),
    r = P.useRef(null),
    a = P.useRef(zke()),
    q = P.useRef(yk()),
    o = P.useRef(null),
    i = P.useRef(yk()),
    s = P.useRef(null),
    l = P.useRef(null),
    c = P.useRef(yk()),
    d = P.useRef({ waves: null, bass: null }),
    p = P.useRef(null),
    f = P.useRef(yk()),
    b = P.useMemo(
      () => ({
        finalMixProbeRef: e,
        collectiveMemoryFramesRef: t,
        collectiveMemoryWindowRef: n,
        collectiveMemorySummaryRef: r,
        collectiveFxRef: a,
        collectiveMemorySendsRef: q,
        psychedelicSpiralRef: o,
        psychedelicSpiralSendsRef: i,
        transientDriveFxRef: s,
        enterHoldPsyFxRef: l,
        transientDriveSendsRef: c,
        enterHoldPsyFxSendsRef: d,
        schwarmdeuterRef: p,
        schwarmdeuterSendsRef: f
      }),
      []
    );
  return { ...b, resonanceFxRuntimeRefs: b };
}
function Gke({ transientRuntimeRef: e, setTransientRuntimeMonitor: t, intervalMs: n = 320 }) {
  P.useEffect(() => {
    // The only UI consumer is inside the collapsible Effects rack.  Never
    // refresh React snapshots or keep a polling timer while the rack is closed.
    const button = document.querySelector(".xen-effects-rack-toggle");
    let /** @type {number | null} */ timer = null;
    const active = () =>
      !!button &&
      button.isConnected &&
      button.getAttribute("aria-expanded") === "true" &&
      !document.hidden;
    const refresh = () => {
      if (active()) t(e.current.getSnapshot());
    };
    const sync = () => {
      if (active()) {
        if (timer === null) {
          refresh();
          timer = window.setInterval(refresh, n);
        }
      } else if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const observer =
      typeof MutationObserver === "function" && button instanceof Node
        ? new MutationObserver(sync)
        : null;
    if (observer)
      observer.observe(/** @type {Node} */ (button), { attributes: true, attributeFilter: ["aria-expanded"] });
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      if (timer !== null) window.clearInterval(timer);
    };
  }, [n, t, e]);
}
function Hke(e) {
  const t = e instanceof HTMLElement ? e : document.activeElement;
  if (!(t instanceof HTMLElement)) return !1;
  const n = t.tagName.toLowerCase();
  return n === "input" || n === "textarea" || t.isContentEditable;
}
function Vke({ room: t, audioCtx: n }) {
  const a = P.useRef(null);
  ((a.current = { room: t, audioCtx: n }),
    P.useEffect(() => {
      const o = (/** @type {Xen.KeyInput} */ i) => {
        if (i.code !== "F8" || i.repeat || Hke(i.target)) return;
        const s = performance.now(),
          l = Number(i.timeStamp),
          c = Number.isFinite(l) && l >= 0 && Math.abs(l - s) <= 6e4 ? l : s,
          d = a.current;
        $j({
          source: "f8",
          perfNowMs: c,
          handledPerfNowMs: s,
          inputQueueDelayMs: Math.max(0, s - c),
          audioNowSec: d.audioCtx?.currentTime ?? null,
          room: d.room
        });
      };
      return (
        window.addEventListener("keydown", o),
        () => window.removeEventListener("keydown", o)
      );
    }, []));
}
function Wke(/** @type {Xen.Props<'nexusParamsRef'>} */ e) {
  return {
    resonanceKeyCaptureGate: {
      resonanceInputActive: e.resonanceInputActive,
      nexusParamsRef: e.nexusParamsRef
    },
    globalBrowserInput: {
      resonanceInputActive: e.resonanceInputActive
    },
    stableMetronomeVisualPulse: {
      metronomePulse: e.metronomePulse,
      scheduleStableRhythmMetronomePulse: e.scheduleStableRhythmMetronomePulse,
      clearStableRhythmMetronomeTimeouts: e.clearStableRhythmMetronomeTimeouts,
      sourceOwnerStillApp: !0
    },
    sourceOwnerStillApp: !0,
    normalizesOnlyLowRiskCallsites: !0,
    highRiskBodiesStillInlineInApp: !0,
    runtimeOwned: !1,
    audioOwned: !1,
    schedulingOwned: !1
  };
}
const Qke = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
function Uke({ resonanceInputActive: t }) {
  P.useEffect(() => {
    const n = (/** @type {Xen.KeyInput} */ r) => {
      Qp(r.target) || (Qke.has(r.key) && (ng(r.target) || t) && r.preventDefault());
    };
    return (
      window.addEventListener("keydown", n, { capture: !0 }),
      () => {
        window.removeEventListener("keydown", n, !0);
      }
    );
  }, [t]);
}
function Kke() {
  P.useEffect(() => {
    const e = (/** @type {WheelEvent} */ t) => {
      if (t.ctrlKey || t.metaKey) {
        t.preventDefault();
        return;
      }
      PSe(t.target) || t.preventDefault();
    };
    return (
      window.addEventListener("wheel", e, { passive: !1, capture: !0 }),
      () => {
        window.removeEventListener("wheel", e, !0);
      }
    );
  }, []);
}
function $ke({ resonanceInputActive: t }) {
  (Kke(), Uke({ resonanceInputActive: t }));
}
function Xke(/** @type {Xen.Props<'nexusParamsRef'>} */ { resonanceInputActive: e, nexusParamsRef: t }) {
  P.useEffect(() => {
    const n = (/** @type {Xen.KeyInput} */ r) => {
      !e || Qp(r.target) || ng(r.target) || (ISe(r, t.current.quantizeOn) && r.preventDefault());
    };
    return (
      window.addEventListener("keydown", n, !0),
      () => window.removeEventListener("keydown", n, !0)
    );
  }, [t, e]);
}
function Yke(e) {
  const t = Wke(e);
  return (
    Xke(t.resonanceKeyCaptureGate),
    {
      globalBrowserInput: t.globalBrowserInput,
      metronomePulse: t.stableMetronomeVisualPulse.metronomePulse,
      keyCaptureMountedAtLegacyCallsite: !0,
      browserBoundaryMustMountAtLegacyCallsite: !0,
      ownsKeyboardMusicalCommands: !1,
      ownsArrowMotionRaf: !1,
      ownsStableRhythmLaneScheduler: !1,
      ownsAudio: !1
    }
  );
}
function Jke(e) {
  $ke(e.globalBrowserInput);
} /* KEY-HEAL-01: a key release that never reaches the page (the OS or the window manager lost it, e.g. under load or around a window
   switch) must not leave a XenSonar hold switched on. Every TRUSTED key or pointer event carries the OS's own view of the modifier
   keys (getModifierState). When a modifier that was pressed here is no longer down there, the lost keyup is replayed on window, so
   every owner (Damp hold on left Alt, Live key ownership, Psy Lab ...) releases it the normal way. Reads only what the browser
   already delivers; grabs nothing, sends nothing to the OS. Zone WARM: one Set lookup per input event. */
const __xenKeyHeal = (() => {
  if (typeof window === "undefined") return null;
  const MOD = {
    AltLeft: "Alt",
    AltRight: "Alt",
    ShiftLeft: "Shift",
    ShiftRight: "Shift",
    ControlLeft: "Control",
    ControlRight: "Control",
    MetaLeft: "Meta",
    MetaRight: "Meta"
  };
  const down = new Map();
  let healed = 0;
  const replay = (code) => {
    down.delete(code);
    healed++;
    try {
      window.dispatchEvent(new KeyboardEvent("keyup", { key: MOD[code], code, bubbles: true }));
    } catch {}
  };
  const check = (/** @type {Xen.AnyInput} */ ev) => {
    if (!ev.isTrusted || typeof ev.getModifierState !== "function" || !down.size) return;
    for (const [code, key] of down) {
      if (ev.type === "keydown" && ev.code === code) continue;
      if (!ev.getModifierState(key) && !(code === "AltRight" && ev.getModifierState("AltGraph")))
        replay(code);
    } /* AltGr on Linux reports AltGraph */
  };
  /* KEY-PHANTOM-01, the reverse case: a trusted key arrives with a modifier active that was never pressed here (Sticky Keys
    latch/lock of the OS, or a modifier stuck in the OS). Other programs then see Alt+Backspace etc. and delete nothing, while the
    Octave hold here ignores modifiers and keeps working; pressing that modifier once ends it. A real hold from before the focus
    shows itself by a keyup without keydown and is no phantom. Shown as a short note; reads only, changes nothing. */
  const NAMES = ["Alt", "Control", "Meta", "Shift"],
    cand = new Map(),
    log = [];
  let note = null,
    noteTimer = 0;
  const held = (/** @type {string} */ n) => {
    for (const v of down.values()) if (v === n) return true;
    return false;
  };
  const say = (/** @type {string} */ text, /** @type {boolean} */ sticky) => {
    try {
      if (!note?.isConnected) {
        note = document.createElement("div");
        note.setAttribute("role", "status");
        note.dataset.xenKeyPhantom = "";
        note.style.cssText =
          "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;max-width:min(560px,calc(100vw - 32px));padding:9px 14px;border-radius:8px;background:#2a2410;color:#ffe7a3;border:1px solid #8a6d1e;font:13px/1.4 system-ui,sans-serif;box-shadow:0 4px 18px #0008;cursor:pointer";
        note.onclick = () => {
          note.remove();
          note = null;
        };
        document.body.appendChild(note);
      }
      note.textContent = text;
      clearTimeout(noteTimer);
      if (!sticky)
        noteTimer = setTimeout(() => {
          note?.remove();
          note = null;
        }, 9000);
    } catch {}
  };
  const entry = (/** @type {string} */ mod, /** @type {string} */ how, /** @type {string} */ code) => {
    log.push({ mod, how, key: code, at: Math.round(performance.now()) });
    if (log.length > 20) log.shift();
  };
  const scan = (/** @type {KeyboardEvent} */ ev) => {
    if (!ev.isTrusted || typeof ev.getModifierState !== "function") return;
    const modName = MOD[ev.code];
    if (modName) {
      const c = cand.get(modName);
      if (!c) return;
      cand.delete(modName);
      if (ev.type === "keyup" && !held(modName)) {
        entry(modName, "was really held", ev.code);
        if (note?.isConnected) say("Key check: " + modName + " was really held, all fine.", false);
      } // keyup without keydown: a real hold from before the focus
      else if (ev.type === "keydown" && !ev.repeat) {
        entry(modName, "released by pressing it", ev.code);
        say(
          "Key check: the system had " +
            modName +
            " switched on without the key being pressed (Sticky Keys or a stuck key, outside XenSonar). Your " +
            modName +
            " press released it.",
          false
        );
      }
      return;
    }
    if (ev.type !== "keydown" || ev.repeat) return;
    let /** @type {string | null} */ shown = null;
    for (const n of NAMES) {
      if (ev.getModifierState(n) && !held(n)) {
        const c = cand.get(n) || { hits: 0 };
        c.hits++;
        cand.set(n, c);
        if (c.hits === 1) entry(n, "active, not pressed", ev.code);
        if (c.hits >= 2 && !shown) shown = n;
      } else if (cand.has(n) && !ev.getModifierState(n)) {
        cand.delete(n);
        entry(n, "gone", ev.code);
      }
    }
    if (shown)
      say(
        "Key check: the system reports " +
          shown +
          " as held, but no " +
          shown +
          " key is pressed. In other programs Backspace then deletes nothing. Press " +
          shown +
          " once to release it. (Sticky Keys or a stuck key, outside XenSonar.)",
        true
      );
    else if (note?.isConnected && !cand.size) say("Key check: no modifier stuck any more.", false);
  };
  window.addEventListener(
    "keydown",
    (ev) => {
      check(ev);
      scan(ev);
      if (ev.isTrusted && MOD[ev.code]) down.set(ev.code, MOD[ev.code]);
    },
    true
  );
  window.addEventListener(
    "keyup",
    (ev) => {
      scan(ev);
      if (ev.isTrusted && MOD[ev.code]) down.delete(ev.code);
      check(ev);
    },
    true
  );
  window.addEventListener("pointerdown", check, true);
  window.addEventListener("pointermove", check, { capture: true, passive: true });
  window.addEventListener("blur", () => {
    down.clear();
    cand.clear();
  }); // the owners release their keys on blur themselves
  const api = {
    diagnostics: () => ({
      down: [...down.keys()],
      healed,
      phantom: log.slice(),
      candidates: [...cand.keys()]
    })
  };
  globalThis.__XenKeyCheck = api;
  return api;
})();
function Zke(e) {
  // P7.6: B + LEFT Alt switches the expression gesture between temporary piano
  // pedals and a latched knob. The chord is consumed until BOTH keys are released.
  const [t, n] = P.useState({
    octave: !1,
    sustain: !1,
    swell: !1,
    damp: !1,
    expressionMode: "pedal"
  });
  const swellHeld = P.useRef(!1),
    dampHeld = P.useRef(!1),
    expression = P.useRef(0);
  const mode = P.useRef("pedal"),
    comboConsumed = P.useRef(!1);
  const octave = P.useRef(!1),
    sustain = P.useRef(!1),
    enter = P.useRef(!1);
  const setSustain = P.useCallback((/** @type {boolean} */ held) => {
    const was = sustain.current;
    sustain.current = held;
    /* PSY-SUS-01 / MOD-SYNTH-01 */ if (typeof __XenSynthRegistry !== "undefined")
      __XenSynthRegistry.sustain(held);
    else typeof __XenPsyLab !== "undefined" && __XenPsyLab.sustain(held);
    n((v) => (v.sustain === held ? v : { ...v, sustain: held }));
    return was;
  }, []);
  const updateExpressionHold = P.useCallback((/** @type {string} */ which, /** @type {boolean} */ held) => {
    const ref = which === "swell" ? swellHeld : dampHeld;
    const changed = ref.current !== held;
    ref.current = held;
    if (held && changed && swellHeld.current && dampHeld.current && !comboConsumed.current) {
      comboConsumed.current = !0;
      mode.current = mode.current === "pedal" ? "knob" : "pedal";
      expression.current = 0; // Do not carry the previous mode's trim into the new mode.
    }
    if (!swellHeld.current && !dampHeld.current) comboConsumed.current = !1;
    n((v) =>
      v[which] === held && v.expressionMode === mode.current
        ? v
        : { ...v, [which]: held, expressionMode: mode.current }
    );
  }, []);
  const setSwell = P.useCallback(
    (/** @type {boolean} */ held) => updateExpressionHold("swell", held),
    [updateExpressionHold]
  );
  const setDamp = P.useCallback(
    (/** @type {boolean} */ held) => updateExpressionHold("damp", held),
    [updateExpressionHold]
  );
  const setOctaveRaw = P.useCallback((held) => {
    octave.current = held;
    n((v) => (v.octave === held ? v : { ...v, octave: held }));
  }, []);
  /* UI-HOLD-INTERVAL-01: the hold's interval comes from __XenHoldInterval (two cards, right-click switches) */
  P.useEffect(() => __XenHoldInterval.bind(setOctaveRaw), [setOctaveRaw]);
  const setOctave = P.useCallback((held) => {
    __XenHoldInterval.press(held);
  }, []);
  const setEnter = P.useCallback((held) => {
    enter.current = held;
  }, []);
  P.useEffect(() => {
    globalThis.__XenLiveHolds = {
      snapshot: () => ({
        octave: octave.current,
        sustain: sustain.current,
        swell: swellHeld.current,
        damp: dampHeld.current
      })
    };
  }, []);
  const reset = P.useCallback(() => {
    swellHeld.current = !1;
    dampHeld.current = !1;
    comboConsumed.current = !1;
    expression.current = 0;
    octave.current = !1;
    __XenHoldInterval.clear();
    sustain.current = !1;
    if (typeof __XenSynthRegistry !== "undefined") __XenSynthRegistry.sustain(false);
    else typeof __XenPsyLab !== "undefined" && __XenPsyLab.sustain(false);
    enter.current = !1;
    n({ octave: !1, sustain: !1, swell: !1, damp: !1, expressionMode: mode.current });
  }, []);
  P.useEffect(() => {
    if (!e) {
      swellHeld.current = !1;
      dampHeld.current = !1;
      comboConsumed.current = !1;
      expression.current = 0;
      return;
    }
    // The physical chord does not produce a volume gesture, and a latched knob
    // at rest requires no RAF work at all.
    if (
      (comboConsumed.current || (!t.swell && !t.damp)) &&
      (mode.current === "knob" || Math.abs(expression.current) < 0.001)
    ) {
      if (mode.current === "pedal" && Math.abs(expression.current) < 0.001) expression.current = 0;
      return;
    }
    let frame = 0,
      last = 0;
    /** @param {number} now */ const tick = now => {
      const dt = last ? Math.min(48, Math.max(0, now - last)) : 16.667;
      last = now;
      const direction = comboConsumed.current
        ? 0
        : (swellHeld.current ? 1 : 0) - (dampHeld.current ? 1 : 0);
      if (direction) {
        expression.current = Math.max(
          -0.26,
          Math.min(
            1,
            expression.current + direction * dt * (mode.current === "pedal" ? 0.00065 : 0.00155)
          )
        );
      } else if (mode.current === "pedal") {
        const next = expression.current * Math.exp(-dt / 220);
        expression.current = Math.abs(next) < 0.001 ? 0 : next;
      }
      if (direction || (mode.current === "pedal" && expression.current !== 0))
        frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      if (frame) cancelAnimationFrame(frame);
    };
  }, [e, t.swell, t.damp, t.expressionMode]);
  P.useEffect(() => {
    if (!e) return;
    const cancel = () => {
      setSustain(!1);
      setSwell(!1);
      setDamp(!1);
    };
    const onVisibility = () => {
      if (document.hidden) cancel();
    };
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [e, setSustain, setSwell, setDamp]);
  return {
    resonanceActionBadges: t,
    waveSoundSwellHeldRef: swellHeld,
    waveSoundSwellRef: expression,
    waveStartOctaveHoldRef: octave,
    longToneHoldRef: sustain,
    enterHoldRef: enter,
    setSustainHoldActive: setSustain,
    setSwellHoldActive: setSwell,
    setDampHoldActive: setDamp,
    setOctaveHoldActive: setOctave,
    setEnterHoldActive: setEnter,
    resetResonanceActionHolds: reset
  };
}
function ePe(e) {
  const [t, n] = P.useState(!1),
    r = P.useCallback(() => {
      n(Qp(document.activeElement));
    }, []);
  return (
    P.useEffect(() => {
      if (!e) {
        n(!1);
        return;
      }
      return (
        r(),
        window.addEventListener("focusin", r),
        window.addEventListener("focusout", r),
        window.addEventListener("pointerdown", r),
        () => {
          (window.removeEventListener("focusin", r),
            window.removeEventListener("focusout", r),
            window.removeEventListener("pointerdown", r));
        }
      );
    }, [r, e]),
    t
  );
}
function tPe({ room: e, nexusActive: t }) {
  const r = e === "RESONANCE" && t,
    o = ePe(r),
    i = Zke(r);
  return {
    resonanceInputActive: r,
    resonanceInputIndicator: o,
    ...i
  };
}
const nPe = (e) => ({
    probeKind: "app-resonance-arrow-motion-raf-callsite-source-probe",
    callsiteOwnerStillApp: !0,
    rafLoopStillInlineInApp: !0,
    requestAnimationFrameOwnerStillApp: !0,
    cancelAnimationFrameOwnerStillApp: !0,
    cursorCommitOwnerStillApp: !0,
    runtimeOwned: !1,
    audioOwned: !1,
    schedulingOwned: !1,
    ...e
  }),
  rPe = (/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs'>} */ e) =>
    nPe({
      effectGate: { resonanceInputActive: e.resonanceInputActive, sourceOwnerStillApp: !0 },
      closureDependencies: {
        resonanceInputActive: e.resonanceInputActive,
        myzelEnabled: e.myzelEnabled,
        bassRootMode: e.bassRootMode
      },
      runtimeRefs: {
        nexusParamsRef: e.nexusParamsRef,
        nexusArrowRef: e.nexusArrowRef,
        nexusRefs: e.nexusRefs,
        focusCursorLastInputRef: e.focusCursorLastInputRef,
        audioCtx: e.audioCtx,
        nexusActive: e.nexusActive
      },
      frameBounds: { gameWidth: e.gameWidth },
      provenance: { arrowInputSource: "arrow" },
      actions: { clampValue: e.clampValue, commitCursorY: e.commitCursorY }
    }),
  aPe = (e) => {
    const {
        nexusParamsRef: t,
        nexusArrowRef: n,
        nexusRefs: r,
        focusCursorLastInputRef: a
      } = e.runtimeRefs,
      o = t.current.cursorSpeed;
    if (n.current.left || n.current.right || n.current.up || n.current.down)
      __cancelResonancePointerMotion(r);
    let i = !1,
      s = !1;
    (n.current.left && ((r.current.cursorX -= o), (i = !0)),
      n.current.right && ((r.current.cursorX += o), (i = !0)),
      __xenLiveGridParams(t.current).lockCursorToGrid ||
        (n.current.up && ((r.current.cursorY -= o), (s = !0)),
        n.current.down && ((r.current.cursorY += o), (s = !0))),
      i &&
        (r.current.cursorX = e.actions.clampValue(r.current.cursorX, 0, e.frameBounds.gameWidth)),
      (i || s) && (a.current = e.provenance.arrowInputSource),
      // HOLDX05: arrow-driven horizontal motion shares exactly the mouse-hover
      // X owner. Vertical arrow motion remains root/cursor control, not EQ.
      i &&
        typeof __XenAvalanche !== "undefined" &&
        __XenAvalanche.hoverX(r.current.cursorX, {
          nexusActive: e.runtimeRefs.nexusActive,
          audioCtx: e.runtimeRefs.audioCtx,
          nexusParamsRef: t,
          nexusRefs: r.current,
          gameWidth: e.frameBounds.gameWidth
        }),
      s && e.actions.commitCursorY(r.current.cursorY, { syncHud: !0, primeSource: "resonance" }));
  },
  oPe = (/** @type {Xen.Props<'audioCtx'>} */ e) => {
    P.useEffect(() => {
      const t = rPe(/** @type {any} */ (e));
      if (!t.effectGate.resonanceInputActive) return;
      let n = 0;
      const r = () => {
        (aPe(t), (n = requestAnimationFrame(r)));
      };
      return ((n = requestAnimationFrame(r)), () => cancelAnimationFrame(n));
    }, [e.resonanceInputActive, e.myzelEnabled, e.bassRootMode, e.audioCtx, e.nexusActive]);
  };
function iPe(/** @type {Xen.KeyInput} */ event) {
  return __XenTs_workspaceAndTransport.isBackquoteHotkeyModeToggle(event);
}
function sPe({
  key,
  hotkeyMode,
  recentLoopHotkeyEntries,
  selectLoopDirect,
  toggleLoopDirect,
  browseLoopWithUmlaut
}) {
  if (hotkeyMode !== "material" && hotkeyMode !== "root-follow") return false;
  const directIdx = kT.indexOf(key);
  if (directIdx !== -1 && directIdx < recentLoopHotkeyEntries.length) {
    selectLoopDirect(recentLoopHotkeyEntries[directIdx].id, "hotkey");
    return true;
  }
  if (key === "#" || key === "'") {
    toggleLoopDirect();
    return true;
  }
  if (key === "ö" || key === "ä") {
    browseLoopWithUmlaut(key);
    return true;
  }
  return false;
}
function lPe(params) {
  return params.resonanceHotkeyMode;
}
function cPe(/** @type {Xen.Props<'updateNParams'>} */ { event, currentMode, updateNParams, preventDefault }) {
  if (!iPe(event)) return false;
  __xenStarterNativeCancel("material");
  __xenStarterNativeCancel("rootFollow");
  updateNParams({
    resonanceHotkeyMode: currentMode === "root-follow" ? "material" : "root-follow"
  });
  preventDefault();
  return true;
}
function uPe({
  key,
  currentMode,
  recentLoopHotkeyEntries,
  recentRootFollowHotkeyEntries,
  selectMaterialLoopDirect,
  selectRootFollowLoopDirect,
  toggleMaterialLoopDirect,
  toggleRootFollowLoopDirect,
  browseMaterialLoopWithUmlaut,
  browseRootFollowLoopWithUmlaut,
  preventDefault
}) {
  const isRootFollow = currentMode === "root-follow";
  const scope = isRootFollow ? "rootFollow" : "material";
  const directIndex = kT.indexOf(key);
  if (
    (currentMode === "material" || currentMode === "root-follow") &&
    directIndex >= 0 &&
    __xenStarterNativePending(scope)
  ) {
    __xenStarterNativeRun(scope, (entries) => {
      const row = entries[directIndex];
      if (!row) return;
      if (isRootFollow) selectRootFollowLoopDirect(row.id);
      else selectMaterialLoopDirect(row.id, "hotkey");
      if (typeof __XenQuick !== "undefined") __XenQuick.pulseEntry(scope, row.id);
    });
    preventDefault();
    return true;
  }
  const handled = sPe({
    key,
    hotkeyMode: currentMode,
    recentLoopHotkeyEntries: isRootFollow ? recentRootFollowHotkeyEntries : recentLoopHotkeyEntries,
    selectLoopDirect: (id) => {
      if (isRootFollow) selectRootFollowLoopDirect(id);
      else selectMaterialLoopDirect(id, "hotkey");
      if (typeof __XenQuick !== "undefined") __XenQuick.pulseEntry(scope, id);
    },
    toggleLoopDirect: isRootFollow ? toggleRootFollowLoopDirect : toggleMaterialLoopDirect,
    browseLoopWithUmlaut: isRootFollow
      ? browseRootFollowLoopWithUmlaut
      : browseMaterialLoopWithUmlaut
  });
  if (!handled) return false;
  preventDefault();
  return true;
}
let __xenLastDirectedPulseRepeatMs = -Infinity;
const __XEN_DIRECTED_PULSE_REPEAT_MIN_MS = 95;
function dPe({
  event,
  key,
  runWithAudio,
  triggerDirectedPulse,
  previewKeyboardWindowShift
}) {
  if (Yz(key)) {
    const direction = uJ(key);
    if (!direction) return true;
    const nowMs = performance.now();
    if (event?.repeat && nowMs - __xenLastDirectedPulseRepeatMs < __XEN_DIRECTED_PULSE_REPEAT_MIN_MS) {
      return true;
    }
    __xenLastDirectedPulseRepeatMs = nowMs;
    runWithAudio(() => triggerDirectedPulse(direction));
    return true;
  }
  const shiftDir = __xenWindowShiftDir(event);
  if (shiftDir !== null) {
    /* KBD-WINDOW-03: moving the window is state, not sound: it is applied at once (even while audio is not ready or cannot start, e.g. a suspended / refused AudioContext); only the preview tone waits for audio. */
    try {
      previewKeyboardWindowShift(shiftDir, true);
    } catch {}
    runWithAudio(() => previewKeyboardWindowShift(0));
    return true;
  }
  return false;
}
function mPe(/** @type {Xen.Props<'updateNParams'>} */ {
  event,
  key,
  params,
  exportedDrumConfigs,
  updateNParams,
  toggleNexusAgent,
  runWithAudio,
  preventDefault
}) {
  const drumStepDir = Eoe(event);
  if (drumStepDir !== null) {
    const patch = Ace({
      drumPatterns: sw,
      exportedDrumConfigs,
      drumConfigMode: params.drumConfigMode,
      drumPattern: params.drumPattern,
      drumConfigId: params.drumConfigId,
      direction: drumStepDir
    });
    if (patch) updateNParams(patch);
    preventDefault();
    return true;
  }
  const agentIndex = ej.indexOf(key);
  if (params.resonanceHotkeyMode === "particle-classic" && agentIndex !== -1 && agentIndex < params.agentEnabled.length) {
    preventDefault();
    runWithAudio(() => toggleNexusAgent(agentIndex, { pingOnEnable: true }), {
      agentIndex,
      command: "nexus-agent-toggle"
    });
    return true;
  }
  return false;
}
function pPe(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ {
  event,
  params,
  runWithAudio,
  changeGridTuning,
  setGridMode,
  resetKeyboardWindow
}) {
  if (pJ(event.key)) {
    runWithAudio(() => {
      changeGridTuning(C5(params.gridTuning, -1));
    });
    return true;
  }
  if (hJ(event.key)) {
    runWithAudio(() => {
      changeGridTuning(C5(params.gridTuning, 1));
    });
    return true;
  }
  if (!fJ(event)) return false;
  /* GRID-MODES-01: the user's cycle order; a mode outside it steps to the first / last slot */
  const modes =
    typeof __xenModeStore !== "undefined"
      ? __xenModeStore.cycleList(Ka(params.gridTuning))
      : Ka(params.gridTuning);
  const currentIdx = modes.findIndex((mode) => mode.value === params.gridMode);
  if (modes.length > 0) {
    runWithAudio(() => {
      const dir = gJ(event);
      const nextIdx =
        currentIdx === -1
          ? dir > 0
            ? 0
            : modes.length - 1
          : (currentIdx + dir + modes.length) % modes.length;
      setGridMode(modes[nextIdx].value);
      resetKeyboardWindow();
    });
  }
  return true;
}
function hPe(/** @type {string} */ system, /** @type {string} */ currentMode, /** @type {number} */ delta) {
  return __XenTs_workspaceAndTransport.cycleModeValue(Ka(system), currentMode, delta);
}
function fPe(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ {
  event,
  params,
  setChurchMode,
  cycleParticleSystem,
  preventDefault
}) {
  const key = event.key;
  if (key === "m" || key === "n") {
    const nextMode = hPe(params.particleSystem, params.churchMode, key === "n" ? 1 : -1);
    if (nextMode) setChurchMode(nextMode);
    preventDefault();
    return true;
  }
  if (key === "-" || key === "_") {
    cycleParticleSystem(key === "_" ? -1 : 1);
    preventDefault();
    return true;
  }
  return false;
}
function gPe({ params, pitchIdx, keyboardWindowOffset }) {
  const liveGrid = __xenLiveGridParams(params);
  const targetHz = wF(
    liveGrid.gridBase,
    liveGrid.gridTuning,
    keyboardWindowOffset,
    pitchIdx,
    liveGrid.manualGridMutedSteps,
    liveGrid.manualGridStepOffsets
  );
  return targetHz === null || !Number.isFinite(targetHz) || targetHz <= 0
    ? { kind: "muted-keyboard-wsb-position", pitchIdx }
    : { kind: "keyboard-wsb-position", pitchIdx, targetHz, targetY: Zs(targetHz) };
}
function bPe(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ {
  event,
  keyboardMirrorActive,
  keyboardWindowOffset,
  params,
  pitchLaneState,
  nowMs,
  rootFollowLoopActive,
  preventDefault,
  ensureKeyboardPitchAudioReadyOnce,
  recordAdaptiveAction,
  commitCursorY,
  shouldEmitKeyboardHoldWavePreview,
  resolveKeyboardWaveStarterSoundPreset,
  resolveKeyboardHoldResidentSession,
  resolveKeyboardInitialNodalHoldOptions
}) {
  const rawIndex = Number.isInteger(event.__xenHwPos)
    ? event.__xenHwPos /* HWKB-01: a hardware key already is a position of the Keyboard window */
    : params.resonanceHotkeyMode === "keyboard-extension"
      ? (() => {
          const third = __xenThirdKeyboardRowIndex(event);
          return third < 0 ? AJ(event, HJ, VJ) : iw.length + third;
        })()
      : AJ(event, HJ, VJ);
  if (rawIndex < 0) return false;
  preventDefault();
  const pitchIdx = keyboardMirrorActive
    ? yJ(
        rawIndex,
        params.resonanceHotkeyMode === "keyboard-extension" ? iw.length + 12 : iw.length
      )
    : rawIndex;
  if (Number.isInteger(event.__xenHwPos) && Math.round(keyboardWindowOffset) + pitchIdx < 0) {
    __XenHwKeyboard.rangeMiss(event.__xenHwPos);
    return true;
  }
  /* HWKB-01: above the top of the Grid there is no note: say so, never play another one */
  if (gPe({ params, pitchIdx, keyboardWindowOffset }).kind === "muted-keyboard-wsb-position") {
    return true;
  }
  // P7.4: OS key-repeat of the SAME held note is not a new root gesture.
  // Do not steal the latest pending pointer update from mouse navigation.
  const pitchTarget = i1e({
    state: pitchLaneState,
    params,
    pitchIdx,
    keyboardWindowOffset,
    nowMs,
    isRepeat: event.repeat
  });
  if (pitchTarget.kind === "muted-pitch") return true;
  if (event.repeat && pitchLaneState.lastPitchIdx === pitchIdx) {
    recordAdaptiveAction("keyboard-input-hold-repeat-coalesced");
    commitCursorY(pitchTarget.targetY, {
      keyboardHoldRepeat: true,
      keyboardFoundationGesture: true,
      previewWave: false,
      syncHud: false,
      syncRootFollowInput: false
    });
    return true;
  }
  if (pitchTarget.kind === "continuous-gliss-target" && event.repeat) {
    recordAdaptiveAction("keyboard-input-gliss-coalesced");
    recordAdaptiveAction("keyboard-input-wave-preview-suppressed");
    commitCursorY(pitchTarget.targetY, {
      keyboardFoundationGesture: true,
      previewWave: false,
      syncHud: true,
      syncRootFollowInput: rootFollowLoopActive
    });
    return true;
  }
  __xenHeldKeys.press(event.code, pitchTarget.targetHz);
  const audioReady = ensureKeyboardPitchAudioReadyOnce();
  const allowPreview =
    shouldEmitKeyboardHoldWavePreview?.(event, {
      targetY: pitchTarget.targetY,
      targetHz: pitchTarget.targetHz
    }) ?? true;
  if (!allowPreview) recordAdaptiveAction("keyboard-input-hold-repeat-coalesced");
  const previewWave = audioReady && allowPreview && !event.repeat;
  const preset = resolveKeyboardWaveStarterSoundPreset?.();
  const thunder = previewWave && __xenThunderLane(params, "klaviatur");
  const hpp = thunder ? __XenHoldPlanRuntime.forHz(params, pitchTarget.targetHz) : null;
  if (!previewWave) recordAdaptiveAction("keyboard-input-wave-preview-suppressed");
  commitCursorY(pitchTarget.targetY, {
    keyboardFoundationGesture: true,
    previewWave,
    syncHud: true,
    syncRootFollowInput: rootFollowLoopActive,
    waveStarterOptions: {
      requestedAtMs: __XenTs_workspaceAndTransport.resolveEventTimestampMs(
        event.timeStamp,
        performance.now(),
        20
      ),
      keyboardGestureSource: "keyboard-direct",
      holdSlotGain: thunder
        ? __xenHoldSlotGain(hpp ? hpp.volumes : params.keyboardHoldSlotVolumes, 0)
        : 1,
      touchGain: __XenHwKeyboard.gainFor(
        event.code
      ) /* HWKB-02: touch of a hardware key (1 for computer keys) */,
      touchBright: __XenHwKeyboard.brightFor?.(event.code) ?? 1 /* TOUCH-01 */,
      keyboardExactPitchHz:
        thunder && !String(preset || "").startsWith("nodal:")
          ? hpp
            ? __xenHoldPitchStateHz(pitchTarget.targetHz, hpp.pitchState, 0)
            : __xenHoldPitchHz(pitchTarget.targetHz, params.keyboardHoldPitchCents, 0)
          : pitchTarget.targetHz,
      holdSession: resolveKeyboardHoldResidentSession?.(event),
      ...resolveKeyboardInitialNodalHoldOptions?.(event),
      ...(resolveKeyboardWaveStarterSoundPreset
        ? {
            waveStarterPresetOverride: preset,
            entrophonWaveActive:
              preset === "entrophon" ||
              (typeof preset === "string" && preset.startsWith("entrophon:"))
          }
        : {})
    }
  });
  return true;
}
function yPe({ event, params, arrowState, cursorY, preventDefault, commitCursorY }) {
  const liveGrid = __xenLiveGridParams(params);
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    XI(arrowState, event.key, true);
    preventDefault();
    return true;
  }
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return false;
  preventDefault();
  if (liveGrid.lockCursorToGrid) {
    if (event.repeat) return true;
    const stepDir = event.key === "ArrowUp" ? 1 : -1;
    const snappedY = uZ(
      cursorY,
      stepDir,
      liveGrid.gridBase,
      liveGrid.gridTuning,
      __xenSnapMutedSteps(liveGrid),
      liveGrid.manualGridStepOffsets
    );
    if (snappedY !== cursorY) commitCursorY(snappedY);
    return true;
  }
  XI(arrowState, event.key, true);
  return true;
}
function SPe(/** @type {Xen.KeyInput} */ event, holdActions, recordAdaptiveAction) {
  if (Yw(event) && event.repeat) {
    event.preventDefault();
    recordAdaptiveAction?.("keyboard-input-hold-repeat-coalesced");
    return true;
  }
  return Xxe(event, holdActions);
}
function vPe({ event, arrowState, holdActions, owned = false }) {
  if (!owned && $q(event)) return false;
  XI(arrowState, event.key, false);
  Yxe(event, holdActions);
  return true;
}
function APe({ runtime, actions }) {
  const {
    event,
    managedLoopMaterial,
    params,
    arrowState,
    cursorY,
    keyboardMirrorActive,
    keyboardWindowOffset,
    pitchLaneState,
    exportedDrumConfigs,
    recentLoopHotkeyEntries,
    recentRootFollowHotkeyEntries,
    rootFollowLoopActive
  } = runtime;
  const {
    holdActions,
    ensureAudioReady,
    reportAudioReadyFailure,
    ensureKeyboardPitchAudioReadyOnce,
    cycleQuantizeGrid,
    runEnterWaveGesture,
    updateNParams,
    triggerDirectedPulse,
    previewKeyboardWindowShift,
    changeGridTuning,
    setGridMode,
    resetKeyboardWindow,
    setChurchMode,
    cycleParticleSystem,
    selectMaterialLoopDirect,
    selectRootFollowLoopDirect,
    toggleMaterialLoopDirect,
    toggleRootFollowLoopDirect,
    browseMaterialLoopWithUmlaut,
    browseRootFollowLoopWithUmlaut,
    toggleNexusAgent,
    nowMs,
    recordAdaptiveAction,
    commitCursorY
  } = actions;
  if (Kxe(event, managedLoopMaterial)) return { handled: false, route: "ignored" };
  const key = __xenNormalizeResonanceKey(event);
  const preventDefault = () => event.preventDefault();
  const runWithAudio = (command, failureContext = {}) => {
    $xe({
      event,
      key,
      ensureAudioReady,
      command,
      failureContext,
      reportFailure: reportAudioReadyFailure
    });
  };
  if (
    yPe({
      event,
      params,
      arrowState,
      cursorY,
      preventDefault,
      commitCursorY: (targetY) => commitCursorY(targetY, { previewWave: true })
    })
  ) {
    return { handled: true, route: "arrow-keydown" };
  }
  if (SPe(event, holdActions, recordAdaptiveAction)) {
    return { handled: true, route: "momentary-hold-keydown" };
  }
  if (event.code === "Tab" && params.quantizeOn) {
    preventDefault();
    cycleQuantizeGrid();
    return { handled: true, route: "quantize-grid-cycle" };
  }
  if (event.key === "Enter") {
    holdActions.setEnterHoldActive(true);
    runWithAudio(() => runEnterWaveGesture({ isRepeat: event.repeat }));
    return { handled: true, route: "enter-wave-hotkey" };
  }
  const currentMode = lPe(params);
  if (cPe({ event, currentMode, updateNParams, preventDefault })) {
    return { handled: true, route: "hotkey-mode-toggle" };
  }
  /* KBD-WINDOW: on layouts where the physical Minus key types "-" (US / EN keyboards) this character hotkey shadowed the Keyboard-Window "up" key, so a window pushed to the bottom could not be moved back. The physical window key wins; Shift+Minus ("_") still cycles the particle systems backwards. */
  if (
    !event.repeat &&
    (key === "-" || key === "_") &&
    !(__xenWindowShiftDir(event) !== null && !event.shiftKey) &&
    fPe({ event, params, setChurchMode, cycleParticleSystem, preventDefault })
  ) {
    return { handled: true, route: "particle-system-hotkey" };
  }
  if (dPe({ event, key, runWithAudio, triggerDirectedPulse, previewKeyboardWindowShift })) {
    return { handled: true, route: "auxiliary-hotkey" };
  }
  if (
    !(currentMode === "keyboard-extension" && __xenThirdKeyboardRowIndex(event) >= 0) &&
    pPe({ event, params, runWithAudio, changeGridTuning, setGridMode, resetKeyboardWindow })
  ) {
    return { handled: true, route: "grid-hotkey" };
  }
  if (!event.repeat) {
    if (fPe({ event, params, setChurchMode, cycleParticleSystem, preventDefault })) {
      return { handled: true, route: "particle-system-hotkey" };
    }
    if (
      uPe({
        key,
        currentMode,
        recentLoopHotkeyEntries,
        recentRootFollowHotkeyEntries,
        selectMaterialLoopDirect,
        selectRootFollowLoopDirect,
        toggleMaterialLoopDirect,
        toggleRootFollowLoopDirect,
        browseMaterialLoopWithUmlaut,
        browseRootFollowLoopWithUmlaut,
        preventDefault
      })
    ) {
      return { handled: true, route: "loop-hotkey-mode" };
    }
    if (
      mPe({
        event,
        key,
        params,
        exportedDrumConfigs,
        updateNParams,
        toggleNexusAgent,
        runWithAudio,
        preventDefault
      })
    ) {
      return { handled: true, route: "non-repeat-auxiliary-hotkey" };
    }
  }
  return bPe({
    event,
    keyboardMirrorActive,
    keyboardWindowOffset,
    params,
    pitchLaneState,
    nowMs: nowMs(),
    rootFollowLoopActive,
    preventDefault,
    ensureKeyboardPitchAudioReadyOnce,
    recordAdaptiveAction,
    commitCursorY,
    shouldEmitKeyboardHoldWavePreview: actions.shouldEmitKeyboardHoldWavePreview,
    resolveKeyboardWaveStarterSoundPreset: actions.resolveKeyboardWaveStarterSoundPreset,
    resolveKeyboardInitialNodalHoldOptions: actions.resolveKeyboardInitialNodalHoldOptions
  })
    ? { handled: true, route: "keyboard-pitch-command" }
    : { handled: false, route: "unhandled" };
}
function MPe(/** @type {Xen.Props<'nexusRefs'>} */ e) {
  // Physical key ownership outlives audio-context listener reattachment. The
  // dedicated lifecycle below owns terminal boundaries, not the routing effect.
  const ownership = P.useRef({ keys: new Map(), serial: 0, enabled: e.resonanceInputActive });
  const latest = P.useRef(e);
  latest.current = e;
  if (!e.resonanceInputActive) ownership.current.enabled = false;
  const holdActions = () => {
    const e = latest.current;
    return {
      setSustainHoldActive: e.actions.setSustainHoldActive,
      setSwellHoldActive: e.actions.setSwellHoldActive,
      setDampHoldActive: e.actions.setDampHoldActive,
      setKeyboardFoundationDetached: (on) =>
        on
          ? __xenKeyboardFoundationDetach.press(
              Number.isFinite(e.rootFollowInputTargetHzRef.current) &&
                e.rootFollowInputTargetHzRef.current > 0
                ? e.rootFollowInputTargetHzRef.current
                : e.actions.freqFromY(e.nexusRefs.current.cursorY),
              e.nexusRefs.current.cursorY
            )
          : (__xenKeyboardFoundationDetach.release(),
            e.actions.fastReconnectRootPitch(e.nexusRefs.current.cursorY)),
      setOctaveHoldActive: e.actions.setOctaveHoldActive,
      setEnterHoldActive: e.actions.setEnterHoldActive,
      releaseHeldScheduledTones: e.actions.releaseHeldScheduledTones
    };
  };
  const releaseOwned = (/** @type {{ key: string; code: string; target?: any; preventDefault?(): void }} */ event) => {
    const owner = ownership.current,
      id = event.code || event.key,
      entry = owner.keys.get(id);
    if (!entry) return false;
    owner.keys.delete(id);
    const current = latest.current;
    // Release the physical identity captured at keydown, even when modifiers or
    // the focused element changed before keyup.
    const released = {
      key: entry.key,
      code: entry.code,
      target: event.target,
      preventDefault: () => event.preventDefault?.()
    };
    /* ROOM5-10 / MOD-SYNTH-01: a held direct synth keyboard note (Psy Lab, VST3 MPE, custom) ends with its key; with the last key up nothing may keep sounding */
    if (typeof __XenSynthRegistry !== "undefined") {
      __XenSynthRegistry.stop("keyboard", id);
      if (owner.keys.size === 0) __XenSynthRegistry.allOff("keyboard");
    } else {
      __XenPsyLab.stop("keyboard", id);
      if (owner.keys.size === 0) __XenPsyLab.allOff("keyboard");
    }
    try {
      current.actions.releaseWaveStarterHoldGestureForKey?.(released);
    } finally {
      if (entry.control)
        vPe({
          event: released,
          arrowState: current.arrowStateRef.current,
          holdActions: holdActions(),
          owned: true
        });
    }
    return true;
  };
  const releaseAll = () => {
    const owner = ownership.current;
    for (const entry of [...owner.keys.values()])
      releaseOwned({ key: entry.key, code: entry.code });
    const arrows = latest.current.arrowStateRef.current;
    arrows.left = false;
    arrows.right = false;
    arrows.up = false;
    arrows.down = false;
    const holds = holdActions();
    const wasSustain = holds.setSustainHoldActive(false);
    if (wasSustain === true) holds.releaseHeldScheduledTones?.({ shorten: true });
    if (typeof __XenSynthRegistry !== "undefined") __XenSynthRegistry.allOff("keyboard");
    else __XenPsyLab.allOff("keyboard");
  };
  P.useEffect(() => {
    const owner = ownership.current;
    owner.enabled = e.resonanceInputActive;
    if (!e.resonanceInputActive) {
      releaseAll();
      return;
    }
    const hidden = () => {
      if (document.hidden) releaseAll();
    };
    /* KEY-PANIC-01: Escape lets go of every key this room holds (notes and the Backspace / Alt / B / Sustain holds), as it does in Psy Lab. It does nothing when no key is held
     and is never consumed, so menus and dialogs still close with it. The way out of a key whose release never arrived (the same key pressed again also works). */
    const panicKey = (/** @type {Xen.KeyInput} */ ev) => {
      if (
        ev.code === "Escape" &&
        !ev.repeat &&
        (owner.keys.size > 0 ||
          globalThis.__XenLiveHolds?.snapshot?.().sustain === true ||
          (typeof __XenPsyLab !== "undefined" && __XenPsyLab.isSustaining?.() === true) ||
          (typeof __XenHolomorph !== "undefined" && __XenHolomorph.isSustaining?.() === true))
      )
        releaseAll();
    };
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("keydown", panicKey, true);
    return () => {
      owner.enabled = false;
      releaseAll();
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("keydown", panicKey, true);
    };
  }, [e.resonanceInputActive]);
  P.useEffect(() => {
    if (!e.resonanceInputActive) {
      __xenKeyboardFoundationDetach.resume();
      return;
    }
    const t = {
      holdActions: holdActions(),
      ensureAudioReady: e.actions.ensureAudioReady,
      reportAudioReadyFailure: e.actions.reportAudioReadyFailure,
      ensureKeyboardPitchAudioReadyOnce: e.actions.ensureKeyboardPitchAudioReadyOnce,
      cycleQuantizeGrid: e.actions.cycleQuantizeGrid,
      runEnterWaveGesture: e.actions.runEnterWaveGesture,
      updateNParams: e.actions.updateNParams,
      toggleKeyboardMirror: () => {
        e.keyboardMirrorRef.current = !e.keyboardMirrorRef.current;
      },
      triggerDirectedPulse: e.actions.triggerDirectedPulse,
      previewKeyboardWindowShift: e.actions.previewKeyboardWindowShift,
      changeGridTuning: e.actions.changeGridTuning,
      setGridMode: e.actions.setGridMode,
      resetKeyboardWindow: () => {
        ((e.keyboardWindowOffsetRef.current = 0), e.actions.setKeyboardWindowStamp((i) => i + 1));
      },
      setChurchMode: e.actions.setChurchMode,
      cycleParticleSystem: e.actions.cycleParticleSystem,
      selectMaterialLoopDirect: e.actions.selectMaterialLoopDirect,
      selectRootFollowLoopDirect: e.actions.selectRootFollowLoopDirect,
      toggleMaterialLoopDirect: e.actions.toggleMaterialLoopDirect,
      toggleRootFollowLoopDirect: e.actions.toggleRootFollowLoopDirect,
      browseMaterialLoopWithUmlaut: e.actions.browseMaterialLoopWithUmlaut,
      browseRootFollowLoopWithUmlaut: e.actions.browseRootFollowLoopWithUmlaut,
      toggleNexusAgent: e.actions.toggleNexusAgent,
      nowMs: () => performance.now(),
      setRootFollowInputTargetHz: (i) => {
        e.rootFollowInputTargetHzRef.current = i;
      },
      getAudioPressureBias: e.actions.getAudioPressureBias,
      getActiveScheduledToneCount: e.actions.getActiveScheduledToneCount,
      recordAdaptiveAction: e.actions.recordAdaptiveAction,
      commitCursorY: e.actions.commitCursorY,
      shouldEmitKeyboardHoldWavePreview: e.actions.shouldEmitKeyboardHoldWavePreview,
      resolveKeyboardWaveStarterSoundPreset: e.actions.resolveKeyboardWaveStarterSoundPreset,
      resolveKeyboardHoldResidentSession: e.actions.resolveKeyboardHoldResidentSession,
      resolveKeyboardInitialNodalHoldOptions: e.actions.resolveKeyboardInitialNodalHoldOptions
    };
    let n = null,
      r = null;
    const a = (/** @type {Xen.KeyInput} */ i) => {
        const owner = ownership.current,
          id = i.code || i.key,
          previous = owner.keys.get(id);
        const token = previous?.token ?? ++owner.serial;
        // The initial Enter may legitimately await AudioContext creation. Keep it
        // current across listener reattachment; keyup/repress and terminal boundaries
        // invalidate its physical owner before the deferred command can create a Hold.
        t.runEnterWaveGesture = (options) => {
          if (
            owner.enabled &&
            latest.current.resonanceInputActive &&
            owner.keys.get(id)?.token === token
          )
            latest.current.actions.runEnterWaveGesture(options);
        };
        n === null
          ? ((n = {
              event: i,
              managedLoopMaterial: e.managedLoopMaterial,
              params: e.paramsRef.current,
              arrowState: e.arrowStateRef.current,
              cursorY: e.nexusRefs.current.cursorY,
              keyboardMirrorActive: e.keyboardMirrorRef.current,
              keyboardWindowOffset: e.keyboardWindowOffsetRef.current,
              pitchLaneState: e.pitchLaneStateRef.current,
              exportedDrumConfigs: e.exportedDrumConfigs,
              recentLoopHotkeyEntries: e.recentLoopHotkeyEntries,
              recentRootFollowHotkeyEntries: e.recentRootFollowHotkeyEntries,
              rootFollowLoopActive: e.rootFollowLoopActive === !0
            }),
            (r = { runtime: n, actions: t }))
          : ((n.event = i),
            (n.params = e.paramsRef.current),
            (n.arrowState = e.arrowStateRef.current),
            (n.cursorY = e.nexusRefs.current.cursorY),
            (n.keyboardMirrorActive = e.keyboardMirrorRef.current),
            (n.keyboardWindowOffset = e.keyboardWindowOffsetRef.current),
            (n.pitchLaneState = e.pitchLaneStateRef.current));
        if (i.key === "ArrowUp" || i.key === "ArrowDown") {
          if (typeof __XenSynthRegistry !== "undefined") __XenSynthRegistry.arrowKey();
          else __XenPsyLab.arrowKey();
        }
        __xenPsyLabKeyCtx.code = id;
        let result;
        try {
          result = APe(r);
        } finally {
          __xenPsyLabKeyCtx.code = null;
        }
        if (result.handled) {
          if (!previous)
            owner.keys.set(id, {
              token,
              key: i.key,
              code: i.code,
              control: ["arrow-keydown", "momentary-hold-keydown", "enter-wave-hotkey"].includes(
                result.route
              )
            });
          else if (result.route === "momentary-hold-keydown") {
            previous.control = true;
            previous.key = i.key;
            previous.code = i.code;
          }
        }
      },
      o = (/** @type {KeyboardEvent} */ i) => {
        if (!releaseOwned(i) && Yw(i)) {
          const h = holdActions();
          const was = h.setSustainHoldActive(!1);
          h.releaseHeldScheduledTones?.(was === !0 ? { shorten: !0 } : void 0);
        }
      };
    return (
      window.addEventListener("keydown", a),
      window.addEventListener("keyup", o),
      () => {
        (window.removeEventListener("keydown", a), window.removeEventListener("keyup", o));
        __xenKeyboardFoundationDetach.resume();
      }
    );
  }, [
    e.resonanceInputActive,
    e.audioCtx,
    e.myzelEnabled,
    e.managedLoopMaterial,
    e.exportedDrumConfigs,
    e.recentLoopHotkeyEntries,
    e.recentRootFollowHotkeyEntries,
    e.rootFollowLoopActive
  ]);
}
