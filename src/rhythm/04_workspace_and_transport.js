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
function __f351SaveDraft(which, value) {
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
function __f351BassPublish(gesture) {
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
function __f350IsRhythmKey(key) {
  return /^(?:drum|bass)/.test(key) || key === "grooveSwing" || key === "quantizeBpm";
}
function __f350RhythmSnapshot(params) {
  const out = {};
  for (const key in params || {}) {
    if (!Object.hasOwn(params, key) || !__f350IsRhythmKey(key)) continue;
    const value = params[key];
    if (value === undefined) continue;
    if (value !== null && typeof value === "number" && !Number.isFinite(value)) continue;
    if (
      ["string", "number", "boolean"].includes(typeof value) ||
      (value && typeof value === "object")
    )
      out[key] = value;
  }
  return out;
}
function __f350RestoreRhythm(defaults) {
  if (typeof window === "undefined") return defaults;
  try {
    const raw = window.localStorage.getItem(__f350RhythmStorageKey);
    if (!raw || raw.length > 131072) return defaults;
    const data = JSON.parse(raw);
    if (
      data?.version !== 1 ||
      !data.params ||
      typeof data.params !== "object" ||
      Array.isArray(data.params)
    )
      return defaults;
    const patch = {};
    for (const [key, value] of Object.entries(data.params)) {
      if (!__f350IsRhythmKey(key) || !Object.hasOwn(defaults, key)) continue;
      const original = defaults[key];
      if (
        typeof value !== typeof original ||
        (typeof value === "number" && !Number.isFinite(value))
      )
        continue;
      if (value && typeof value === "object") {
        if (
          (!Array.isArray(value) && Array.isArray(original)) ||
          (Array.isArray(value) && !Array.isArray(original))
        )
          continue;
        // Convert through JSON to ensure an owned plain structure, never prototypes.
        const clean = JSON.parse(
          JSON.stringify(value, (k, v) =>
            ["__proto__", "constructor", "prototype"].includes(k) ? undefined : v
          )
        );
        if (JSON.stringify(clean).length > 32768) continue;
        patch[key] = clean;
      } else if (
        (typeof value === "string" && value.length <= 512) ||
        typeof value === "number" ||
        typeof value === "boolean"
      )
        patch[key] = value;
    }
    if (
      patch.bassClipId === __f351BassScratchId &&
      (!__f351BassDraft || __f351BassDraft.clip?.id !== __f351BassScratchId)
    ) {
      patch.bassPatternMode = "preset";
      patch.bassClipId = "";
    }
    return { ...defaults, ...patch };
  } catch {
    return defaults;
  }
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
  ax = { ripples: 32, sectorPulses: 18 },
  j9 = ({ waveRadius: e, baseWaveMaxRadius: t, clampValue: n }) => t * n(e ?? 1, 0.35, 2.2),
  H9 = (/** @type {{ refs: Xen.LiveGraph; [detail: string]: any }} */ {
    refs: e,
    waveRadius: t,
    waveDecay: n,
    baseWaveMaxRadius: r,
    clampValue: a,
    direction: o,
    cursorAtEvent: h
  }) => {
    const x = h?.x ?? e.cursorX,
      y = h?.y ?? e.cursorY;
    if (e.ripples.length >= ax.ripples)
      return { cursorX: x, cursorY: y, isSector: !1, direction: o };
    const i = clockMs(),
      s = {
        x,
        y,
        radius: 0,
        life: 1,
        maxRadius: j9({ waveRadius: t, baseWaveMaxRadius: r, clampValue: a }),
        decay: n ?? "linear",
        direction: o,
        hitAgents: [],
        launchedAtMs: i,
        timeLocked: !0,
        displayRadius: 0,
        displayPrevRadius: 0
      };
    return (e.ripples.push(s), { cursorX: x, cursorY: y, isSector: !1, direction: o });
  },
  X2e = (/** @type {{ refs: Xen.LiveGraph; [detail: string]: any }} */ {
    refs: e,
    waveRadius: t,
    waveDecay: n,
    baseWaveMaxRadius: r,
    clampValue: a,
    direction: o,
    maxSectorPulses: i = ax.sectorPulses
  }) => {
    const s = Number.isNaN(i)
      ? ax.sectorPulses
      : Math.max(0, Math.min(ax.sectorPulses, Math.floor(i)));
    if (e.sectorPulses.length >= s)
      return { cursorX: e.cursorX, cursorY: e.cursorY, isSector: !0, direction: o, capped: !0 };
    const l = clockMs(),
      c = {
        x: e.cursorX,
        y: e.cursorY,
        radius: 0,
        life: 1,
        maxRadius: j9({ waveRadius: t, baseWaveMaxRadius: r, clampValue: a }),
        decay: n ?? "linear",
        direction: o,
        hitAgents: [],
        launchedAtMs: l,
        timeLocked: !0,
        displayRadius: 0,
        displayPrevRadius: 0
      };
    return (
      e.sectorPulses.push(c),
      { cursorX: e.cursorX, cursorY: e.cursorY, isSector: !0, direction: o, capped: !1 }
    );
  },
  V9 = (e, t) => (
    e.markWaveLaunch(),
    e.playWaveStartSound(e.freqFromY(t.cursorY), t.isSector, { waveLaunchX: t.cursorX }),
    t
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
const Z2e = { CUT_UPLOAD: "cut-upload" },
  eke = { MATERIAL_INTAKE_GATEWAY: "material-intake-gateway" },
  FL = Z2e.CUT_UPLOAD,
  wp = eke.MATERIAL_INTAKE_GATEWAY;
function tke(e, t = Date.now()) {
  return { reason: FL, target: wp, token: `cut-upload:${e}`, createdAt: t };
}
function nke(e) {
  if (!e || typeof e != "object") return !1;
  const t = e;
  return (
    t.reason === FL &&
    t.target === wp &&
    typeof t.token == "string" &&
    t.token.length > 0 &&
    typeof t.createdAt == "number" &&
    Number.isFinite(t.createdAt)
  );
}
function dy(e) {
  return nke(e);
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
function rS(e, t) {
  const n = Ka(e);
  return n.some((r) => r.value === t) ? t : (n[0]?.value ?? "chromatic");
}
function ike(e, t) {
  const n = lw(e),
    r = rS(e, t),
    a = MF(e, r),
    o = n.map(() => 1);
  return {
    nodes: n,
    resolvedMode: r,
    nextEnabled: a,
    nextVolumes: o,
    nexusPatch: { particleSystem: e, churchMode: r, agentEnabled: a, agentVolumes: o }
  };
}
function ske(e, t) {
  const n = rS(e, t),
    r = Au(n, e);
  return { resolvedMode: n, nextEnabled: r, nexusPatch: { churchMode: n, agentEnabled: r } };
}
function lke(e, t) {
  const n = rS(e, t),
    r = Au(n, e),
    a = Zd(e),
    o = [];
  for (let i = 0; i < a; i += 1) r[i] || o.push(i);
  return { resolvedMode: n, nextMutes: o, nexusPatch: { gridMode: n, manualGridMutedSteps: o } };
}
function gke() {
  const [activeOvertoneMixer, setActiveOvertoneMixer] = P.useState("drone");
  return { activeOvertoneMixer, setActiveOvertoneMixer };
}
function xke() {
  const e = P.useRef(null);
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
    let timer = null;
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
    const e = (t) => {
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
  const held = (n) => {
    for (const v of down.values()) if (v === n) return true;
    return false;
  };
  const say = (text, sticky) => {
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
  const entry = (mod, how, code) => {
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
    let shown = null;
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
  const setSustain = P.useCallback((held) => {
    const was = sustain.current;
    sustain.current = held;
    /* PSY-SUS-01 / MOD-SYNTH-01 */ if (typeof __XenSynthRegistry !== "undefined")
      __XenSynthRegistry.sustain(held);
    else typeof __XenPsyLab !== "undefined" && __XenPsyLab.sustain(held);
    n((v) => (v.sustain === held ? v : { ...v, sustain: held }));
    return was;
  }, []);
  const updateExpressionHold = P.useCallback((which, held) => {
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
    (held) => updateExpressionHold("swell", held),
    [updateExpressionHold]
  );
  const setDamp = P.useCallback(
    (held) => updateExpressionHold("damp", held),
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
    const tick = (now) => {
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
function iPe(/** @type {Xen.KeyInput} */ e) {
  return e.code === "Backquote" && !e.ctrlKey && !e.metaKey && !e.altKey;
}
function sPe(e) {
  const {
    key: t,
    hotkeyMode: n,
    recentLoopHotkeyEntries: r,
    selectLoopDirect: a,
    toggleLoopDirect: o,
    browseLoopWithUmlaut: i
  } = e;
  if (n !== "material" && n !== "root-follow") return !1;
  const s = kT.indexOf(t);
  return s !== -1 && s < r.length
    ? (a(r[s].id, "hotkey"), !0)
    : t === "#" || t === "'"
      ? (o(), !0)
      : t === "ö" || t === "ä"
        ? (i(t), !0)
        : !1;
}
function lPe(e) {
  return e.resonanceHotkeyMode;
}
function cPe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const { event: t, currentMode: n, updateNParams: r, preventDefault: a } = e;
  return iPe(t)
    ? (__xenStarterNativeCancel("material"),
      __xenStarterNativeCancel("rootFollow"),
      r({ resonanceHotkeyMode: n === "root-follow" ? "material" : "root-follow" }),
      a(),
      !0)
    : !1;
}
function uPe(e) {
  const {
      key: t,
      currentMode: n,
      recentLoopHotkeyEntries: r,
      recentRootFollowHotkeyEntries: a,
      selectMaterialLoopDirect: o,
      selectRootFollowLoopDirect: i,
      toggleMaterialLoopDirect: s,
      toggleRootFollowLoopDirect: l,
      browseMaterialLoopWithUmlaut: c,
      browseRootFollowLoopWithUmlaut: d,
      preventDefault: p
    } = e,
    f = n === "root-follow";
  const scope = f ? "rootFollow" : "material",
    directIndex = kT.indexOf(t);
  if (
    (n === "material" || n === "root-follow") &&
    directIndex >= 0 &&
    __xenStarterNativePending(scope)
  ) {
    __xenStarterNativeRun(scope, (entries) => {
      const row = entries[directIndex];
      if (!row) return;
      if (f) i(row.id);
      else o(row.id, "hotkey");
      if (typeof __XenQuick !== "undefined") __XenQuick.pulseEntry(scope, row.id);
    });
    p();
    return true;
  }
  return sPe({
    key: t,
    hotkeyMode: n,
    recentLoopHotkeyEntries: f ? a : r,
    selectLoopDirect: (g) => {
      if (f) i(g);
      else o(g, "hotkey");
      if (typeof __XenQuick !== "undefined")
        __XenQuick.pulseEntry(f ? "rootFollow" : "material", g);
    },
    toggleLoopDirect: f ? l : s,
    browseLoopWithUmlaut: f ? d : c
  })
    ? (p(), !0)
    : !1;
}
let __xenLastDirectedPulseRepeatMs = -Infinity;
const __XEN_DIRECTED_PULSE_REPEAT_MIN_MS = 95;
function dPe(e) {
  const {
    event: t,
    key: n,
    runWithAudio: r,
    triggerDirectedPulse: a,
    previewKeyboardWindowShift: o
  } = e;
  if (Yz(n)) {
    const i = uJ(n);
    if (!i) return !0;
    const nowMs = performance.now();
    if (t?.repeat && nowMs - __xenLastDirectedPulseRepeatMs < __XEN_DIRECTED_PULSE_REPEAT_MIN_MS) {
      return !0;
    }
    __xenLastDirectedPulseRepeatMs = nowMs;
    return (r(() => a(i)), !0);
  }
  {
    const i = __xenWindowShiftDir(t);
    if (i !== null) {
      /* KBD-WINDOW-03: moving the window is state, not sound: it is applied at once (even while audio is not ready or cannot start, e.g. a suspended / refused AudioContext); only the preview tone waits for audio. */ try {
        o(i, !0);
      } catch {}
      return (r(() => o(0)), !0);
    }
  }
  return !1;
}
function mPe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const {
      event: t,
      key: n,
      params: r,
      exportedDrumConfigs: a,
      updateNParams: o,
      toggleNexusAgent: i,
      runWithAudio: s,
      preventDefault: l
    } = e,
    c = Eoe(t);
  if (c !== null) {
    const p = Ace({
      drumPatterns: sw,
      exportedDrumConfigs: a,
      drumConfigMode: r.drumConfigMode,
      drumPattern: r.drumPattern,
      drumConfigId: r.drumConfigId,
      direction: c
    });
    return (p && o(p), l(), !0);
  }
  const d = ej.indexOf(n);
  return r.resonanceHotkeyMode === "particle-classic" && d !== -1 && d < r.agentEnabled.length
    ? (l(),
      s(() => i(d, { pingOnEnable: !0 }), { agentIndex: d, command: "nexus-agent-toggle" }),
      !0)
    : !1;
}
function pPe(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ e) {
  const {
    event: t,
    params: n,
    runWithAudio: r,
    changeGridTuning: a,
    setGridMode: o,
    resetKeyboardWindow: i
  } = e;
  if (pJ(t.key))
    return (
      r(() => {
        a(C5(n.gridTuning, -1));
      }),
      !0
    );
  if (hJ(t.key))
    return (
      r(() => {
        a(C5(n.gridTuning, 1));
      }),
      !0
    );
  if (!fJ(t)) return !1;
  /* GRID-MODES-01: the user's cycle order; a mode outside it steps to the first / last slot */ const s =
      typeof __xenModeStore !== "undefined"
        ? __xenModeStore.cycleList(Ka(n.gridTuning))
        : Ka(n.gridTuning),
    l = s.findIndex((c) => c.value === n.gridMode);
  return (
    s.length > 0 &&
      r(() => {
        const c = gJ(t),
          d = l === -1 ? (c > 0 ? 0 : s.length - 1) : (l + c + s.length) % s.length,
          p = s[d].value;
        (o(p), i());
      }),
    !0
  );
}
function hPe(e, t, n) {
  const r = Ka(e),
    a = r.findIndex((i) => i.value === t);
  if (a === -1) return null;
  const o = (a + n + r.length) % r.length;
  return r[o]?.value ?? null;
}
function fPe(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ e) {
  const { event: t, params: n, setChurchMode: r, cycleParticleSystem: a, preventDefault: o } = e,
    i = t.key;
  if (i === "m" || i === "n") {
    const s = hPe(n.particleSystem, n.churchMode, i === "n" ? 1 : -1);
    return (s && r(s), o(), !0);
  }
  return i === "-" || i === "_" ? (a(i === "_" ? -1 : 1), o(), !0) : !1;
}
function gPe({ params: e, pitchIdx: t, keyboardWindowOffset: n }) {
  e = __xenLiveGridParams(e);
  const r = wF(e.gridBase, e.gridTuning, n, t, e.manualGridMutedSteps, e.manualGridStepOffsets);
  return r === null || !Number.isFinite(r) || r <= 0
    ? { kind: "muted-keyboard-wsb-position", pitchIdx: t }
    : { kind: "keyboard-wsb-position", pitchIdx: t, targetHz: r, targetY: Zs(r) };
}
function bPe(/** @type {{ params: Xen.LiveParams; [own: string]: any }} */ e) {
  const {
      event: t,
      keyboardMirrorActive: n,
      keyboardWindowOffset: r,
      params: a,
      pitchLaneState: o,
      nowMs: i,
      rootFollowLoopActive: s,
      preventDefault: l,
      ensureKeyboardPitchAudioReadyOnce: c,
      recordAdaptiveAction: d,
      commitCursorY: p,
      shouldEmitKeyboardHoldWavePreview: f,
      resolveKeyboardWaveStarterSoundPreset: b,
      resolveKeyboardHoldResidentSession: z,
      resolveKeyboardInitialNodalHoldOptions: Z
    } = e,
    g = Number.isInteger(t.__xenHwPos)
      ? t.__xenHwPos /* HWKB-01: a hardware key already is a position of the Keyboard window */
      : a.resonanceHotkeyMode === "keyboard-extension"
        ? (() => {
            const third = __xenThirdKeyboardRowIndex(t);
            return third < 0 ? AJ(t, HJ, VJ) : iw.length + third;
          })()
        : AJ(t, HJ, VJ);
  if (g < 0) return !1;
  l();
  const y = n
    ? yJ(g, a.resonanceHotkeyMode === "keyboard-extension" ? iw.length + 12 : iw.length)
    : g;
  if (Number.isInteger(t.__xenHwPos) && Math.round(r) + y < 0)
    return (__XenHwKeyboard.rangeMiss(t.__xenHwPos), !0);
  /* HWKB-01: above the top of the Grid there is no note: say so, never play another one */ if (
    gPe({ params: a, pitchIdx: y, keyboardWindowOffset: r }).kind === "muted-keyboard-wsb-position"
  )
    return !0;
  // P7.4: OS key-repeat of the SAME held note is not a new root gesture.
  // Do not steal the latest pending pointer update from mouse navigation.
  const A = i1e({
    state: o,
    params: a,
    pitchIdx: y,
    keyboardWindowOffset: r,
    nowMs: i,
    isRepeat: t.repeat
  });
  if (A.kind === "muted-pitch") return !0;
  if (t.repeat && o.lastPitchIdx === y)
    return (
      d("keyboard-input-hold-repeat-coalesced"),
      p(A.targetY, {
        keyboardHoldRepeat: true,
        keyboardFoundationGesture: true,
        previewWave: !1,
        syncHud: !1,
        syncRootFollowInput: !1
      }),
      !0
    );
  if (A.kind === "continuous-gliss-target" && t.repeat)
    return (
      d("keyboard-input-gliss-coalesced"),
      d("keyboard-input-wave-preview-suppressed"),
      p(A.targetY, {
        keyboardFoundationGesture: true,
        previewWave: !1,
        syncHud: !0,
        syncRootFollowInput: s
      }),
      !0
    );
  __xenHeldKeys.press(t.code, A.targetHz);
  const M = c(),
    v = f?.(t, { targetY: A.targetY, targetHz: A.targetHz }) ?? !0;
  v || d("keyboard-input-hold-repeat-coalesced");
  const w = M && v && !t.repeat,
    preset = b?.(),
    thunder = w && __xenThunderLane(a, "klaviatur"),
    hpp = thunder ? __XenHoldPlanRuntime.forHz(a, A.targetHz) : null;
  return (
    w || d("keyboard-input-wave-preview-suppressed"),
    p(A.targetY, {
      keyboardFoundationGesture: true,
      previewWave: w,
      syncHud: !0,
      syncRootFollowInput: s,
      waveStarterOptions: {
        requestedAtMs: (() => {
          const _n = performance.now(),
            _ts = Number(t.timeStamp);
          return Number.isFinite(_ts) && Math.abs(_n - _ts) <= 20 ? _ts : _n;
        })(),
        keyboardGestureSource: "keyboard-direct",
        holdSlotGain: thunder ? __xenHoldSlotGain(hpp ? hpp.volumes : a.keyboardHoldSlotVolumes, 0) : 1,
        touchGain: __XenHwKeyboard.gainFor(
          t.code
        ) /* HWKB-02: touch of a hardware key (1 for computer keys) */,
        touchBright: __XenHwKeyboard.brightFor?.(t.code) ?? 1 /* TOUCH-01 */,
        keyboardExactPitchHz:
          thunder && !String(preset || "").startsWith("nodal:")
            ? hpp
              ? __xenHoldPitchStateHz(A.targetHz, hpp.pitchState, 0)
              : __xenHoldPitchHz(A.targetHz, a.keyboardHoldPitchCents, 0)
            : A.targetHz,
        holdSession: z?.(t),
        ...Z?.(t),
        ...(b
          ? {
              waveStarterPresetOverride: preset,
              entrophonWaveActive:
                preset === "entrophon" ||
                (typeof preset === "string" && preset.startsWith("entrophon:"))
            }
          : {})
      }
    }),
    !0
  );
}
function yPe({
  event: e,
  params: t,
  arrowState: n,
  cursorY: r,
  preventDefault: a,
  commitCursorY: o
}) {
  t = __xenLiveGridParams(t);
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") return (XI(n, e.key, !0), a(), !0);
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return !1;
  if ((a(), t.lockCursorToGrid)) {
    if (e.repeat) return !0;
    const i = e.key === "ArrowUp" ? 1 : -1,
      s = uZ(r, i, t.gridBase, t.gridTuning, __xenSnapMutedSteps(t), t.manualGridStepOffsets);
    return (s !== r && o(s), !0);
  }
  return (XI(n, e.key, !0), !0);
}
function SPe(/** @type {Xen.KeyInput} */ e, t, n) {
  return Yw(e) && e.repeat
    ? (e.preventDefault(), n?.("keyboard-input-hold-repeat-coalesced"), !0)
    : Xxe(e, t);
}
function vPe({ event: e, arrowState: t, holdActions: n, owned: r = false }) {
  return !r && $q(e) ? !1 : (XI(t, e.key, !1), Yxe(e, n), !0);
}
function APe({ runtime: e, actions: t }) {
  const {
      event: n,
      managedLoopMaterial: r,
      params: a,
      arrowState: o,
      cursorY: i,
      keyboardMirrorActive: s,
      keyboardWindowOffset: l,
      pitchLaneState: c,
      exportedDrumConfigs: d,
      recentLoopHotkeyEntries: p,
      recentRootFollowHotkeyEntries: f,
      rootFollowLoopActive: b
    } = e,
    {
      holdActions: g,
      ensureAudioReady: y,
      reportAudioReadyFailure: x,
      ensureKeyboardPitchAudioReadyOnce: A,
      cycleQuantizeGrid: M,
      runEnterWaveGesture: v,
      updateNParams: w,
      toggleKeyboardMirror: R,
      triggerDirectedPulse: k,
      previewKeyboardWindowShift: I,
      changeGridTuning: E,
      setGridMode: F,
      resetKeyboardWindow: L,
      setChurchMode: B,
      cycleParticleSystem: O,
      selectMaterialLoopDirect: T,
      selectRootFollowLoopDirect: _,
      toggleMaterialLoopDirect: G,
      toggleRootFollowLoopDirect: j,
      browseMaterialLoopWithUmlaut: N,
      browseRootFollowLoopWithUmlaut: W,
      toggleNexusAgent: V,
      nowMs: U,
      recordAdaptiveAction: H,
      commitCursorY: q
    } = t;
  if (Kxe(n, r)) return { handled: !1, route: "ignored" };
  const K = __xenNormalizeResonanceKey(n),
    Y = () => n.preventDefault(),
    J = (te, X = {}) => {
      $xe({
        event: n,
        key: K,
        ensureAudioReady: y,
        command: te,
        failureContext: X,
        reportFailure: x
      });
    };
  if (
    yPe({
      event: n,
      params: a,
      arrowState: o,
      cursorY: i,
      preventDefault: Y,
      commitCursorY: (te) => q(te, { previewWave: !0 })
    })
  )
    return { handled: !0, route: "arrow-keydown" };
  if (SPe(n, g, H)) return { handled: !0, route: "momentary-hold-keydown" };
  if (n.code === "Tab" && a.quantizeOn)
    return (Y(), M(), { handled: !0, route: "quantize-grid-cycle" });
  if (n.key === "Enter")
    return (
      g.setEnterHoldActive(!0),
      J(() => v({ isRepeat: n.repeat })),
      { handled: !0, route: "enter-wave-hotkey" }
    );
  const Z = lPe(a);
  if (cPe({ event: n, currentMode: Z, updateNParams: w, preventDefault: Y }))
    return { handled: !0, route: "hotkey-mode-toggle" };
  /* KBD-WINDOW: on layouts where the physical Minus key types "-" (US / EN keyboards) this character hotkey shadowed the Keyboard-Window "up" key, so a window pushed to the bottom could not be moved back. The physical window key wins; Shift+Minus ("_") still cycles the particle systems backwards. */ if (
    !n.repeat &&
    (K === "-" || K === "_") &&
    !(__xenWindowShiftDir(n) !== null && !n.shiftKey) &&
    fPe({ event: n, params: a, setChurchMode: B, cycleParticleSystem: O, preventDefault: Y })
  )
    return { handled: !0, route: "particle-system-hotkey" };
  if (
    dPe({
      event: n,
      key: K,
      runWithAudio: J,
      triggerDirectedPulse: k,
      previewKeyboardWindowShift: I
    })
  )
    return { handled: !0, route: "auxiliary-hotkey" };
  if (
    !(Z === "keyboard-extension" && __xenThirdKeyboardRowIndex(n) >= 0) &&
    pPe({
      event: n,
      params: a,
      runWithAudio: J,
      changeGridTuning: E,
      setGridMode: F,
      resetKeyboardWindow: L
    })
  )
    return { handled: !0, route: "grid-hotkey" };
  if (!n.repeat) {
    if (fPe({ event: n, params: a, setChurchMode: B, cycleParticleSystem: O, preventDefault: Y }))
      return { handled: !0, route: "particle-system-hotkey" };
    if (
      uPe({
        key: K,
        currentMode: Z,
        recentLoopHotkeyEntries: p,
        recentRootFollowHotkeyEntries: f,
        selectMaterialLoopDirect: T,
        selectRootFollowLoopDirect: _,
        toggleMaterialLoopDirect: G,
        toggleRootFollowLoopDirect: j,
        browseMaterialLoopWithUmlaut: N,
        browseRootFollowLoopWithUmlaut: W,
        preventDefault: Y
      })
    )
      return { handled: !0, route: "loop-hotkey-mode" };
    if (
      mPe({
        event: n,
        key: K,
        params: a,
        exportedDrumConfigs: d,
        updateNParams: w,
        toggleNexusAgent: V,
        runWithAudio: J,
        preventDefault: Y
      })
    )
      return { handled: !0, route: "non-repeat-auxiliary-hotkey" };
  }
  return bPe({
    event: n,
    keyboardMirrorActive: s,
    keyboardWindowOffset: l,
    params: a,
    pitchLaneState: c,
    nowMs: U(),
    rootFollowLoopActive: b,
    preventDefault: Y,
    ensureKeyboardPitchAudioReadyOnce: A,
    recordAdaptiveAction: H,
    commitCursorY: q,
    shouldEmitKeyboardHoldWavePreview: t.shouldEmitKeyboardHoldWavePreview,
    resolveKeyboardWaveStarterSoundPreset: t.resolveKeyboardWaveStarterSoundPreset,
    resolveKeyboardInitialNodalHoldOptions: t.resolveKeyboardInitialNodalHoldOptions
  })
    ? { handled: !0, route: "keyboard-pitch-command" }
    : { handled: !1, route: "unhandled" };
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
          (typeof __XenPsyLab !== "undefined" && __XenPsyLab.isSustaining?.() === true))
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
      o = (i) => {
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
